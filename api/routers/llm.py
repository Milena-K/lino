from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
import base64
import logging
import os

import gnupg
import httpx
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from ollama import AsyncClient, ResponseError
from pydantic import BaseModel, Base64Bytes, TypeAdapter, ValidationError

from api.db.db_types import MessageJSON
from api.routers.dependencies import get_current_user

BASE_URL = "http://localhost:11434"
MODEL = "llama3.2:1B"

router = APIRouter(
    prefix="/llm",
    tags=["llm"],
    dependencies=[Depends(get_current_user)],
    responses={404: {"description": "Not found"}},
)

gpg = gnupg.GPG()
BASE = Path(__file__).resolve().parent
key_path = (BASE / ".." / "llm" / "keys" / "private-backup.asc").resolve()
priv_key = gpg.import_keys(key_path.read_text().strip())


class EncryptedRequest(BaseModel):
    enc_messages: Base64Bytes
    enc_aes: str


class EncryptedRequestTitle(BaseModel):
    enc_title_message: Base64Bytes
    enc_aes: str


class TitleResponse(BaseModel):
    enc_title: str  # base64 AES-GCM blob


messages_adapter = TypeAdapter(list[MessageJSON])


def decrypt_aes_key(enc_aes: str) -> bytes:
    result = gpg.decrypt(enc_aes)
    if not result.ok:
        raise HTTPException(status_code=400, detail=result.status)
    return bytes(result.data)


def aes_decrypt(aes_key: bytes, data: bytes) -> bytes:
    iv, ct = data[:12], data[12:]
    try:
        return AESGCM(aes_key).decrypt(iv, ct, None)
    except (InvalidTag, ValueError):  # ValueError: wrong key or nonce length
        raise HTTPException(status_code=400, detail="AES decryption failed")


def aes_encrypt(aes_key: bytes, plaintext: bytes) -> bytes:
    nonce = os.urandom(12)
    return nonce + AESGCM(aes_key).encrypt(nonce, plaintext, associated_data=None)


@contextmanager
def ollama_errors() -> Iterator[None]:
    try:
        yield
    except ResponseError as e:
        logging.error(f"Ollama returned an error: {e}")
        raise HTTPException(status_code=502, detail="The language model returned an error.")
    except (ConnectionError, httpx.TransportError) as e:
        logging.error(f"Ollama is not reachable: {e}")
        raise HTTPException(status_code=503, detail="The language model is not available.")


@router.post("")
async def llm(req: EncryptedRequest) -> StreamingResponse:
    aes_key = decrypt_aes_key(req.enc_aes)
    try:
        messages = messages_adapter.validate_json(aes_decrypt(aes_key, req.enc_messages))
    except ValidationError:
        raise HTTPException(status_code=400, detail="Invalid messages.")

    with ollama_errors():
        response = await AsyncClient(host=BASE_URL).chat(
            model=MODEL, stream=True, messages=messages
        )
        first_chunk = await anext(response, None)

    async def generate():
        if first_chunk is None:
            return
        yield aes_encrypt(aes_key, first_chunk.message.content.encode())
        async for chunk in response:
            if chunk:
                yield aes_encrypt(aes_key, chunk.message.content.encode())

    return StreamingResponse(generate(), media_type="application/octet-stream")


@router.post("/title")
async def title(req: EncryptedRequestTitle) -> TitleResponse:
    aes_key = decrypt_aes_key(req.enc_aes)
    try:
        message = MessageJSON.model_validate_json(aes_decrypt(aes_key, req.enc_title_message))
    except ValidationError:
        raise HTTPException(status_code=400, detail="Invalid message.")

    with ollama_errors():
        response = await AsyncClient(host=BASE_URL).chat(
            model=MODEL, stream=False, messages=[message]
        )
    blob = aes_encrypt(aes_key, response.message.content.encode("utf-8"))
    return TitleResponse(enc_title=base64.b64encode(blob).decode("ascii"))

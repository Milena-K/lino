from pathlib import Path
import base64
import json
import os

import gnupg
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from ollama import AsyncClient
from pydantic import BaseModel, Base64Bytes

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


def decrypt_aes_key(enc_aes: str) -> bytes:
    result = gpg.decrypt(enc_aes)
    if not result.ok:
        raise HTTPException(status_code=400, detail=result.status)
    return bytes(result.data)


def aes_decrypt(aes_key: bytes, data: bytes) -> bytes:
    iv, ct = data[:12], data[12:]
    try:
        return AESGCM(aes_key).decrypt(iv, ct, None)
    except InvalidTag:
        raise HTTPException(status_code=400, detail="AES decryption failed")


def aes_encrypt(aes_key: bytes, plaintext: bytes) -> bytes:
    nonce = os.urandom(12)
    return nonce + AESGCM(aes_key).encrypt(nonce, plaintext, associated_data=None)


@router.post("")
async def llm(req: EncryptedRequest):
    aes_key = decrypt_aes_key(req.enc_aes)
    messages = json.loads(aes_decrypt(aes_key, req.enc_messages).decode("utf-8"))

    async def generate():
        response = await AsyncClient(host=BASE_URL).chat(
            model=MODEL, stream=True, messages=messages
        )
        async for chunk in response:
            if chunk:
                yield aes_encrypt(aes_key, chunk.message.content.encode())

    return StreamingResponse(generate(), media_type="application/octet-stream")


@router.post("/title")
async def title(req: EncryptedRequestTitle):
    aes_key = decrypt_aes_key(req.enc_aes)
    message = [json.loads(aes_decrypt(aes_key, req.enc_title_message).decode("utf-8"))]
    response = await AsyncClient(host=BASE_URL).chat(
        model=MODEL, stream=False, messages=message
    )
    blob = aes_encrypt(aes_key, response.message.content.encode("utf-8"))
    return {"enc_title": base64.b64encode(blob).decode("ascii")}

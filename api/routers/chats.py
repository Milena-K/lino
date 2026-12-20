from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from api.db.db_types import MessageJSON as Message
from pydantic import BaseModel, Field, Base64Bytes
from pathlib import Path
from ollama import AsyncClient
from typing import List
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.exceptions import InvalidTag
import api.db.main as db
import uuid
import gnupg
import os
import base64
import json

BASE_URL = "http://localhost:11434"
# BASE_URL = "https://jubilant-space-potato-9q5pv6x4755f996r-11434.app.github.dev/"

router = APIRouter(
    prefix="/chat",
    tags=["chat"],
    # dependencies=[Depends(get_token_header)],
    responses={404: {"description": "Not found"}},
)

gpg = gnupg.GPG()
BASE = Path(__file__).resolve().parent
key_path = (BASE / ".." / "llm" / "keys" / "private-backup.asc").resolve()
# key_path = os.getenv("PGP_KEY_PATH", "./llm/keys/private-backup.asc")
priv_key = gpg.import_keys(key_path.read_text().strip())
print(priv_key.fingerprints)
# pub_key = gpg.import_keys(
#     Path("/home/milena/Documents/Uni/bachelors/lino/api/llm/keys/public.asc")
#     .read_text()
#     .strip()
# )
# print(pub_key.fingerprints)
# print(gpg.list_keys(secret=True))


class PromptRequest(BaseModel):
    messages: List[Message]

@router.post("/")
# async def chat_stream(request: PromptRequest):
async def chat_stream(request: PromptRequest):
    """The user writes a prompt and receives a response back."""
    # TODO The request should be first decrypted and then a response should be generated

    async def generate():
        response = await AsyncClient().chat(
            model="llama3.2:1B", stream=True, messages=request.messages
        )
        async for chunk in response:
            if chunk:
                yield chunk.message.content.encode()

    return StreamingResponse(generate(), media_type="text/plain")


@router.get("/{username}/{chat_id}")
async def read_chat(username: str, chat_id: int, session_key: str):
    # TODO check maybe also if session key matches the latest session key
    user_id = await db.get_user_id(username)
    if user_id is None:
        raise HTTPException(status_code=404, detail="User not found")

    user_session_key = await db.get_login_record

    chat = await db.get_chat_by_id(user_id, chat_id)
    if chat is None:
        raise HTTPException(status_code=404, detail="Chat not found.")
    return chat


def encrypt_message(message: str) -> str:
    """Encrypt a string, return armored ciphertext."""
    encrypted = gpg.encrypt(
        message,
        priv_key.fingerprints[0],
        armor=True,  # ASCII-armored output (text-safe)
        always_trust=True,  # skip trust-model prompt for your own key
    )
    if not encrypted.ok:
        raise RuntimeError(
            f"Encryption failed: {encrypted.status} / {encrypted.stderr}"
        )
    return str(encrypted)


def decrypt_message(ciphertext: str) -> str:
    """Decrypt an armored string, return plaintext."""
    decrypted = gpg.decrypt(
        ciphertext,
    )
    if not decrypted.ok:
        print("ok:", decrypted.ok)
        print("status:", decrypted.status)
        print("stderr:\n", decrypted.stderr)
        raise RuntimeError(f"Decryption failed: {decrypted.status} / {decrypted}")

    return str(decrypted)


class CreateChatRequest(BaseModel):
    enc_messages: str #base64
    username: str

class SaveChatRequest(BaseModel):
    username: str
    enc_messages: str #base64
    enc_title: str #base64
    chat_uuid: str | None

@router.post("/save")
async def save(req: SaveChatRequest):
    user_id = await db.get_user_id(req.username)
    chat_bytes = base64.b64decode(req.enc_messages)
    title_bytes = base64.b64decode(req.enc_title)
    print(title_bytes)
    await db.update_chat(user_id, req.chat_uuid, chat_bytes, title_bytes)

class DeleteChatRequest(BaseModel):
    username: str
    chat_uuid: str

@router.post("/delete")
async def delete(req: DeleteChatRequest):
    user_id = await db.get_user_id(req.username)
    await db.delete_chat(user_id, req.chat_uuid)

# @router.post("/chat/{user_id}")
# async def save_chat(user_id: int, chat_id: int,  messages: MessageJSON):
#     """Saves chat to db, this func should be called by the client after each response from /chat"""
#     user_id = await db.get_user_id(username)
#     if user_id is None:
#         raise HTTPException(status_code=404, detail="User not found")
#     if chat_id is None:
#         await db.create_chat(user_id, "New chat", messages)

#     chat = await db.get_chat_by_id(user_id, chat_id)
#     if chat is None:
#         raise HTTPException(status_code=404, detail="Chat not found.")
#     await db.update_chat(user_id, chat_id, messages)

@router.post("/create")
async def create(req: CreateChatRequest):
    user_id = await db.get_user_id(req.username)
    print("chat")
    chat_bytes = base64.b64decode(req.enc_messages)
    chat_uuid = await db.create_chat(user_id, chat_bytes)
    if chat_uuid:
        return {"chat_uuid": chat_uuid}

class EncryptedRequest(BaseModel):
    enc_messages: Base64Bytes
    enc_aes: str


@router.post("/llm")
async def llm(req: EncryptedRequest):
    # decrypt AES key with private PGP key
    print(req.enc_aes)
    print(req.enc_messages)
    result = gpg.decrypt(req.enc_aes)
    if not result.ok:
        raise HTTPException(status_code=400, detail=result.status)
    aes_key = bytes(result.data)
    print("aes_key ok")
    # decrypt messages with AES key
    data = req.enc_messages
    # print(enc_bytes)
    iv, ct = data[:12], data[12:]

    plaintext = AESGCM(aes_key).decrypt(iv, ct, None)
    messages = json.loads(plaintext.decode("utf-8"))
    # print(req.enc_aes_key)
    print(messages)

    async def generate():
        response = await AsyncClient(host=BASE_URL).chat(
            model="llama3.2:1B", stream=True, messages=messages
        )

        async for chunk in response:
            if chunk:
                nonce = os.urandom(12)
                plaintext = chunk.message.content.encode()
                ciphertext = AESGCM(aes_key).encrypt(
                    nonce, plaintext, associated_data=None
                )
                blob = nonce + ciphertext
                yield blob

    return StreamingResponse(generate(), media_type="application/octet-stream")


class EncryptedRequestTitle(BaseModel):
    enc_title_message: Base64Bytes
    enc_aes: str

@router.post("/llm/title")
async def title(req: EncryptedRequestTitle):
    # decrypt AES key with private PGP key
    aes_blob= gpg.decrypt(req.enc_aes)
    if not aes_blob.ok:
        raise HTTPException(status_code=400, detail=aes_blob.status)
    aes_key = bytes(aes_blob.data)
    # decrypt messages with AES key
    data = req.enc_title_message
    if isinstance(data, str):                 # if the client sent base64 text
        data = base64.b64decode(data)
    iv, ct = data[:12], data[12:]
    try:
        message_bytes = AESGCM(aes_key).decrypt(iv, ct, None)
    except InvalidTag:
        raise HTTPException(status_code=400, detail="AES decryption failed")

    message = [json.loads(message_bytes.decode("utf-8"))]
    response = await AsyncClient(host=BASE_URL).chat(
        model="llama3.2:1B", stream=False, messages=message
    )
    plaintext = response.message.content.encode("utf-8")
    print(plaintext)
    nonce = os.urandom(12)
    ciphertext = AESGCM(aes_key).encrypt(
        nonce, plaintext, associated_data=None
    )
    return {"enc_title": base64.b64encode(nonce + ciphertext).decode("ascii")}

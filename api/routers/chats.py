from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from api.db.db_types import User
from api.routers.dependencies import get_current_user
import api.db.main as db
import uuid
import base64

router = APIRouter(
    prefix="/chat",
    tags=["chat"],
    dependencies=[Depends(get_current_user)],
    responses={404: {"description": "Not found"}},
)

class CreateChatRequest(BaseModel):
    enc_messages: str  # base64

class SaveChatRequest(BaseModel):
    enc_messages: str
    enc_title: str
    chat_uuid: str | None

class DeleteChatRequest(BaseModel):
    chat_uuid: str


class ChatListItem(BaseModel):
    chat_uuid: str
    title: str | None  # base64 AES-GCM blob, None until the first save


@router.get("/list")
async def list_chats(user: User = Depends(get_current_user)) -> list[ChatListItem]:
    rows = await db.list_chats(user.user_id)
    return [
        ChatListItem(
            chat_uuid=str(chat_id),
            title=base64.b64encode(title).decode() if title else None,
        )
        for chat_id, title in rows
    ]


@router.get("/{chat_id}")
async def read_chat(chat_id: uuid.UUID, user: User = Depends(get_current_user)):
    chat = await db.get_chat_by_id(user.user_id, str(chat_id))
    if chat is None:
        raise HTTPException(status_code=404, detail="Chat not found.")
    title, messages = chat
    return {
        "title": base64.b64encode(title).decode() if title else None,
        "messages": base64.b64encode(messages).decode(),
    }


@router.post("/save")
async def save(req: SaveChatRequest, user: User = Depends(get_current_user)):
    await db.update_chat(user.user_id, req.chat_uuid,
                         base64.b64decode(req.enc_messages), base64.b64decode(req.enc_title))


@router.post("/delete")
async def delete(req: DeleteChatRequest, user: User = Depends(get_current_user)):
    await db.delete_chat(user.user_id, req.chat_uuid)


@router.post("/create")
async def create(req: CreateChatRequest, user: User = Depends(get_current_user)):
    chat_uuid = await db.create_chat(user.user_id, base64.b64decode(req.enc_messages))
    if chat_uuid:
        return {"chat_uuid": str(chat_uuid)}


# def encrypt_message(message: str) -> str:
#     """Encrypt a string, return armored ciphertext."""
#     encrypted = gpg.encrypt(
#         message,
#         priv_key.fingerprints[0],
#         armor=True,  # ASCII-armored output (text-safe)
#         always_trust=True,  # skip trust-model prompt for your own key
#     )
#     if not encrypted.ok:
#         raise RuntimeError(
#             f"Encryption failed: {encrypted.status} / {encrypted.stderr}"
#         )
#     return str(encrypted)


# def decrypt_message(ciphertext: str) -> str:
#     """Decrypt an armored string, return plaintext."""
#     decrypted = gpg.decrypt(
#         ciphertext,
#     )
#     if not decrypted.ok:
#         print("ok:", decrypted.ok)
#         print("status:", decrypted.status)
#         print("stderr:\n", decrypted.stderr)
#         raise RuntimeError(f"Decryption failed: {decrypted.status} / {decrypted}")

#     return str(decrypted)

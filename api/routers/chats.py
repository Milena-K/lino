from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel, Base64Bytes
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
    enc_messages: Base64Bytes

class SaveChatRequest(BaseModel):
    enc_messages: Base64Bytes
    enc_title: Base64Bytes
    chat_uuid: uuid.UUID

class DeleteChatRequest(BaseModel):
    chat_uuid: uuid.UUID


class ChatListItem(BaseModel):
    chat_uuid: str
    title: str | None  # base64 AES-GCM blob, None until the first save


class ChatResponse(BaseModel):
    title: str | None  # base64 AES-GCM blob, None until the first save
    messages: str  # base64 AES-GCM blob


class CreateChatResponse(BaseModel):
    chat_uuid: uuid.UUID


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


@router.post("/save", status_code=204)
async def save(req: SaveChatRequest, user: User = Depends(get_current_user)) -> None:
    if not await db.update_chat(user.user_id, req.chat_uuid, req.enc_messages, req.enc_title):
        raise HTTPException(status_code=404, detail="Chat not found.")


@router.post("/delete", status_code=204)
async def delete(req: DeleteChatRequest, user: User = Depends(get_current_user)) -> None:
    await db.delete_chat(user.user_id, req.chat_uuid)


@router.post("/create", status_code=201)
async def create(req: CreateChatRequest, user: User = Depends(get_current_user)) -> CreateChatResponse:
    chat_uuid = await db.create_chat(user.user_id, req.enc_messages)
    if chat_uuid is None:
        raise HTTPException(status_code=500, detail="Chat could not be created.")
    return CreateChatResponse(chat_uuid=chat_uuid)


@router.get("/{chat_id}")
async def read_chat(chat_id: uuid.UUID, user: User = Depends(get_current_user)) -> ChatResponse:
    chat = await db.get_chat_by_id(user.user_id, chat_id)
    if chat is None:
        raise HTTPException(status_code=404, detail="Chat not found.")
    title, messages = chat
    return ChatResponse(
        title=base64.b64encode(title).decode() if title else None,
        messages=base64.b64encode(messages).decode(),
    )

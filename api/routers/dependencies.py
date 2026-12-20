import os
from datetime import timedelta
from dotenv import load_dotenv
from fastapi import Request, HTTPException
from api.db.db_types import User
import api.db.main as db

load_dotenv()

SESSION_COOKIE = "session"
SESSION_TTL = timedelta(hours=int(os.getenv("SESSION_TTL_HOURS", "12")))
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "true").lower() == "true"
COOKIE_SAMESITE = os.getenv("COOKIE_SAMESITE", "lax")


async def get_current_user(request: Request) -> User:
    token = request.cookies.get(SESSION_COOKIE)
    if not token:
        raise HTTPException(status_code=401, detail="Not logged in.")
    user = await db.get_session_user(db.hash_token(token))
    if user is None:
        raise HTTPException(status_code=401, detail="Session expired or invalid.")
    return user

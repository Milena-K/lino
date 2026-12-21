from typing import Annotated

from psycopg.errors import UniqueViolation
from pydantic import BaseModel, Field
from fastapi import Depends, APIRouter, HTTPException
from pyrate_limiter import Duration, Limiter, Rate
from fastapi_limiter.depends import RateLimiter
from dotenv import load_dotenv
from datetime import datetime

from api.db.db_types import User
import os
import opaquepy

import api.db.main as db
from opaquepy import create_setup

import secrets
from fastapi import Depends, APIRouter, HTTPException, Request, Response
from api.routers.dependencies import (
    get_current_user, SESSION_COOKIE, SESSION_TTL, COOKIE_SECURE, COOKIE_SAMESITE,
)

load_dotenv()


server_setup = os.getenv("OPAQUE_SERVER_SETUP")

router = APIRouter(
    prefix="/auth",
    tags=["auth"],
    dependencies=[
        Depends(RateLimiter(limiter=Limiter(Rate(100, Duration.SECOND * 60))))
    ],
    responses={404: {"description": "Not found"}},
)


Username = Annotated[str, Field(max_length=100)]


class RegistrationRequest(BaseModel):
    username: Username
    regReq: str


class RegistrationFinishRequest(BaseModel):
    username: Username
    registration_record: str


class LoginRequest(BaseModel):
    username: Username
    login_request: str


class LoginFinishRequest(BaseModel):
    username: Username
    request_finish: str


class UserResponse(BaseModel):
    username: str


class LogoutResponse(BaseModel):
    ok: bool


@router.post("/register")
async def register(request: RegistrationRequest) -> str:
    if not isinstance(server_setup, str):
        raise HTTPException(500, "Server setup string not found.")

    try:
        reg_response = opaquepy.register(
            server_setup,
            request.regReq,
            request.username,
        )
    except ValueError:
        raise HTTPException(400, "Invalid registration request.")
    return reg_response


@router.post("/register_finish", status_code=201)
async def register_finish(request: RegistrationFinishRequest) -> None:
    user = await db.get_user(request.username)
    if user is None:
        try:
            record = opaquepy.register_finish(request.registration_record)
        except ValueError:
            raise HTTPException(400, "Invalid registration record.")
        try:
            await db.create_user(request.username, record)
        except UniqueViolation:  # someone registered the name after the check above
            raise HTTPException(409, "That username is already in use.")
    else:
        raise HTTPException(409, "That username is already in use.")


@router.post("/login")
async def login(request: LoginRequest) -> str:
    user: User | None = await db.get_user(request.username)
    if user is None:
        raise HTTPException(401, "Invalid username or password.")
    user_record = user.registration_record

    if not isinstance(server_setup, str):
        raise HTTPException(500, "Server setup string not found.")

    try:
        response, credential_secret = opaquepy.login(
            server_setup, user_record, request.login_request, request.username
        )
    except ValueError:
        raise HTTPException(400, "Invalid login request.")
    await db.delete_credential_secret(user.user_name)
    await db.create_credential_secret(user.user_name, credential_secret, str(datetime.now()))
    return response


@router.post("/login_finish")
async def login_finish(request: LoginFinishRequest, response: Response) -> UserResponse:
    user = await db.get_user(request.username)
    if user is None:
        raise HTTPException(401, "Invalid username or password.")

    user_state = await db.get_credential_secret(user.user_name)
    if user_state is None:
        raise HTTPException(400, "Login step 1 did not complete correctly.")

    try:
        opaquepy.login_finish(request.request_finish, user_state)  # raises on wrong password
    except Exception:
        raise HTTPException(401, "Invalid username or password.")
    finally:
        await db.delete_credential_secret(user.user_name)

    token = secrets.token_urlsafe(32)
    await db.create_session(user.user_id, db.hash_token(token), SESSION_TTL)
    response.set_cookie(
        key=SESSION_COOKIE,
        value=token,
        max_age=int(SESSION_TTL.total_seconds()),
        httponly=True,
        secure=COOKIE_SECURE,
        samesite=COOKIE_SAMESITE,
        path="/",
    )
    return UserResponse(username=user.user_name)


@router.post("/logout")
async def sign_out(request: Request, response: Response) -> LogoutResponse:
    token = request.cookies.get(SESSION_COOKIE)
    if token:
        await db.delete_session(db.hash_token(token))
    response.delete_cookie(SESSION_COOKIE, path="/", secure=COOKIE_SECURE,
                           httponly=True, samesite=COOKIE_SAMESITE)
    return LogoutResponse(ok=True)


@router.get("/me")
async def me(user: User = Depends(get_current_user)) -> UserResponse:
    return UserResponse(username=user.user_name)



if __name__ == "__main__":
    print(create_setup())

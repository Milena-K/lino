import api.db.main as db
from fastapi import APIRouter, HTTPException, Depends, Response
from api.db.db_types import User
from api.routers.dependencies import get_current_user, SESSION_COOKIE

router = APIRouter(
    prefix="/users",
    tags=["users"],
    responses={404: {"description": "Not found"}}
)

@router.post("/delete/{username}", status_code=204)
async def delete_user(username: str, response: Response, user: User = Depends(get_current_user)) -> None:
    if username != user.user_name:
        raise HTTPException(status_code=403, detail="Forbidden")
    await db.delete_user(username)
    response.delete_cookie(SESSION_COOKIE, path="/")

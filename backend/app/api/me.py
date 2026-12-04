"""GET /api/me: who the access token belongs to. Lets the frontend check that it can reach the API as the student."""
from fastapi import APIRouter, Depends

from app.core.auth import CurrentUser, get_current_user

router = APIRouter(prefix="/api", tags=["account"])


@router.get("/me")
async def read_me(user: CurrentUser = Depends(get_current_user)) -> dict[str, str]:
    return {"userId": user.id}

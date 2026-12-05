"""The signed-in student's account.

GET /api/me      who the access token belongs to (lets the frontend check it can reach the API as the student).
DELETE /api/me   permanently delete the student's own account and all their data (Settings > Account). 204 on success,
                 503 {"kind": "account_deletion_unavailable"} when the server has no secret key configured,
                 502 {"kind": "unavailable"} when Supabase doesn't delete it, 429 after 3 tries a minute.
"""
from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.core.auth import CurrentUser, get_current_user
from app.core.rate_limit import RateLimiter, get_rate_limiter
from app.services.account import AccountDeleter, AccountDeletionError, get_account_deleter

router = APIRouter(prefix="/api", tags=["account"])

DELETES_PER_MINUTE = 3


@router.get("/me")
async def read_me(user: CurrentUser = Depends(get_current_user)) -> dict[str, str]:
    return {"userId": user.id}


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
async def delete_me(
    user: CurrentUser = Depends(get_current_user),
    deleter: AccountDeleter | None = Depends(get_account_deleter),
    limiter: RateLimiter = Depends(get_rate_limiter),
) -> Response:
    # Only ever the caller's own account: the id comes from the verified token, never from the request.
    limiter.check(user.id, "delete_account", DELETES_PER_MINUTE)
    if deleter is None:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, detail={"kind": "account_deletion_unavailable"})
    try:
        await deleter.delete(user.id)
    except AccountDeletionError:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, detail={"kind": "unavailable"}) from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)

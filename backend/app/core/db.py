"""Database access AS the signed-in student.

Requests go to Supabase's REST API (PostgREST) with the publishable key and the student's own access token, so Row
Level Security applies exactly as it does in the browser: a student can only reach their own rows. Student data is
never read or written with the secret key.

The one exception is `shared_db()`: the optional secret key (SUPABASE_SECRET_KEY), used only by
services/shared_research.py to save course research that every student shares, a table students may only read.
"""
from __future__ import annotations

from collections.abc import AsyncIterator

from fastapi import Depends
from postgrest import AsyncPostgrestClient

from app.core.auth import CurrentUser, get_current_user
from app.core.config import get_settings

DB_TIMEOUT_SECONDS = 10.0


def user_db(token: str) -> AsyncPostgrestClient:
    settings = get_settings()
    client = AsyncPostgrestClient(
        f"{settings.supabase_url}/rest/v1",
        headers={
            "apikey": settings.supabase_publishable_key,
            "Accept": "application/json",
            "Content-Type": "application/json",
        },
        timeout=DB_TIMEOUT_SECONDS,
    )
    client.auth(token)
    return client


def shared_db() -> AsyncPostgrestClient | None:
    """A server-only client with the secret key, or None when it isn't configured. Only for shared_course_research."""
    settings = get_settings()
    key = settings.supabase_secret_key
    if not key:
        return None
    client = AsyncPostgrestClient(
        f"{settings.supabase_url}/rest/v1",
        headers={"apikey": key, "Accept": "application/json", "Content-Type": "application/json"},
        timeout=DB_TIMEOUT_SECONDS,
    )
    if key.startswith("eyJ"):
        # Legacy service_role JWT (e.g. the local stack): also goes in Authorization. New sb_secret_ keys must not.
        client.auth(key)
    return client


async def get_user_db(user: CurrentUser = Depends(get_current_user)) -> AsyncIterator[AsyncPostgrestClient]:
    """FastAPI dependency: a client acting as the current student, closed after the request."""
    client = user_db(user.token)
    try:
        yield client
    finally:
        await client.aclose()

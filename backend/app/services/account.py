"""Deleting a student's account: the Auth user, through Supabase's Auth admin API with the backend's secret key.

Postgres removes everything else: every student table (profiles, semesters, planned courses and meetings, the saved
AI key, course research, taken courses) references auth.users with ON DELETE CASCADE. Shared course research is not
tied to a student and stays.

The secret key travels in the `apikey` header. New `sb_secret_...` keys must not go in `Authorization: Bearer`
(they aren't JWTs, https://supabase.com/docs/guides/api/api-keys); a legacy service_role JWT (`eyJ...`, e.g. the
local stack) also goes in Authorization, as in app/core/db.py.
"""
from __future__ import annotations

import logging
from typing import Protocol

import httpx

from app.core.config import Settings, get_settings

logger = logging.getLogger(__name__)

DELETE_TIMEOUT_SECONDS = 10.0


class AccountDeletionError(Exception):
    """Supabase didn't delete the user (unreachable, rejected the key, or another error). Never carries the key."""


class AccountDeleter(Protocol):
    async def delete(self, user_id: str) -> None: ...


class SupabaseAccountDeleter:
    def __init__(self, settings: Settings, secret_key: str, transport: httpx.AsyncBaseTransport | None = None) -> None:
        self._settings = settings
        self._secret_key = secret_key
        self._transport = transport

    def _headers(self) -> dict[str, str]:
        headers = {"apikey": self._secret_key}
        if self._secret_key.startswith("eyJ"):
            headers["Authorization"] = f"Bearer {self._secret_key}"
        return headers

    async def delete(self, user_id: str) -> None:
        url = f"{self._settings.supabase_url}/auth/v1/admin/users/{user_id}"
        try:
            async with httpx.AsyncClient(transport=self._transport, timeout=DELETE_TIMEOUT_SECONDS) as client:
                response = await client.delete(url, headers=self._headers())
        except httpx.HTTPError:
            raise AccountDeletionError("Supabase Auth could not be reached") from None
        # 404: the user is already gone (e.g. a repeated request), which is what the student asked for.
        if response.status_code in (200, 204, 404):
            return
        logger.warning("Account deletion failed with status %s", response.status_code)
        raise AccountDeletionError(f"Supabase Auth answered {response.status_code}")


def get_account_deleter() -> AccountDeleter | None:
    """FastAPI dependency: the deleter, or None when SUPABASE_SECRET_KEY isn't configured. Tests override it."""
    settings = get_settings()
    if not settings.supabase_secret_key:
        return None
    return SupabaseAccountDeleter(settings, settings.supabase_secret_key)

"""Storage of a student's encrypted AI key in public.ai_credentials, always as that student (RLS).

Only ciphertext and the 4-character hint are stored; encryption happens before `save` (app/core/crypto.py).
Database error details can quote row values, so every storage failure becomes a bare StoreError.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Protocol

import httpx
from fastapi import Depends
from postgrest import AsyncPostgrestClient
from postgrest.exceptions import APIError

from app.core.db import get_user_db

TABLE = "ai_credentials"
COLUMNS = "provider,key_ciphertext,key_hint,verified_at"


class StoreError(RuntimeError):
    """The key couldn't be read or written. Carries no database text."""


@dataclass(frozen=True)
class StoredKey:
    provider: str
    key_ciphertext: str
    key_hint: str
    verified_at: datetime


class AiKeyStore(Protocol):
    async def get(self, user_id: str) -> StoredKey | None: ...
    async def save(self, user_id: str, provider: str, key_ciphertext: str, key_hint: str) -> StoredKey: ...
    async def delete(self, user_id: str) -> None: ...


def _row_to_key(row: dict) -> StoredKey:
    return StoredKey(
        provider=row["provider"],
        key_ciphertext=row["key_ciphertext"],
        key_hint=row["key_hint"],
        verified_at=datetime.fromisoformat(row["verified_at"]),
    )


class PostgrestAiKeyStore:
    def __init__(self, db: AsyncPostgrestClient) -> None:
        self._db = db

    async def get(self, user_id: str) -> StoredKey | None:
        try:
            response = await self._db.from_(TABLE).select(COLUMNS).eq("user_id", user_id).limit(1).execute()
        except (APIError, httpx.HTTPError):
            raise StoreError("Could not read the saved key") from None
        rows = response.data or []
        return _row_to_key(rows[0]) if rows else None

    async def save(self, user_id: str, provider: str, key_ciphertext: str, key_hint: str) -> StoredKey:
        now = datetime.now(timezone.utc).isoformat()
        row = {
            "user_id": user_id,
            "provider": provider,
            "key_ciphertext": key_ciphertext,
            "key_hint": key_hint,
            "verified_at": now,
            "updated_at": now,
        }
        try:
            response = await self._db.from_(TABLE).upsert(row, on_conflict="user_id").execute()
        except (APIError, httpx.HTTPError):
            raise StoreError("Could not save the key") from None
        rows = response.data or []
        if not rows:
            raise StoreError("Could not save the key")
        return _row_to_key(rows[0])

    async def delete(self, user_id: str) -> None:
        try:
            await self._db.from_(TABLE).delete().eq("user_id", user_id).execute()
        except (APIError, httpx.HTTPError):
            raise StoreError("Could not remove the key") from None


def get_ai_key_store(db: AsyncPostgrestClient = Depends(get_user_db)) -> AiKeyStore:
    """FastAPI dependency; tests override it with an in-memory store."""
    return PostgrestAiKeyStore(db)

"""Helpers shared by the endpoints that use the student's own saved AI key."""
from __future__ import annotations

from fastapi import HTTPException, status

from app.core.auth import CurrentUser
from app.core.crypto import KeyCipher, KeyDecryptError
from app.services.ai_key_store import AiKeyStore, StoredKey, StoreError


def api_error(code: int, kind: str) -> HTTPException:
    """Errors carry a machine-readable kind only ({"detail": {"kind": ...}}); the frontend picks the words."""
    return HTTPException(status_code=code, detail={"kind": kind})


async def require_saved_key(user: CurrentUser, key_store: AiKeyStore) -> StoredKey:
    """The student's saved key, or 409 no_key (the UI shows "add your key") / 503 when storage is down."""
    try:
        stored = await key_store.get(user.id)
    except StoreError:
        raise api_error(status.HTTP_503_SERVICE_UNAVAILABLE, "storage_unavailable") from None
    if stored is None:
        raise api_error(status.HTTP_409_CONFLICT, "no_key")
    return stored


def decrypt_key(cipher: KeyCipher, stored: StoredKey) -> str:
    """The plain key for this request only, or 409 key_unreadable (encrypted with a key the server no longer has)."""
    try:
        return cipher.decrypt(stored.key_ciphertext)
    except KeyDecryptError:
        raise api_error(status.HTTP_409_CONFLICT, "key_unreadable") from None

"""The student's own AI API key: GET (provider + hint), POST (test, encrypt, save), DELETE.

Rules (PRP ai-certs-2): the key is tested with the provider before it's saved, stored only encrypted, never returned
or logged, and only ever used for this student's requests. Errors carry a machine-readable kind only.
"""
from __future__ import annotations

import re

from fastapi import APIRouter, Depends, HTTPException, Response, status

from app.core.auth import CurrentUser, get_current_user
from app.core.crypto import KeyCipher, get_key_cipher, key_hint
from app.core.rate_limit import RateLimiter, get_rate_limiter
from app.schemas.ai import KeyStatus, SaveKeyRequest
from app.services.ai.base import KEY_PROBLEMS, AIError
from app.services.ai.factory import ProviderFactory, get_provider_factory
from app.services.ai_key_store import AiKeyStore, StoreError, get_ai_key_store

router = APIRouter(prefix="/api/ai", tags=["ai"])

SAVES_PER_MINUTE = 5
# Real keys are long (~100+ characters) printable ASCII with no spaces; anything else is a copy/paste mistake.
KEY_PATTERN = re.compile(r"^[!-~]{20,400}$")


def storage_unavailable() -> HTTPException:
    return HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail={"kind": "storage_unavailable"})


def _status(stored) -> KeyStatus:
    if stored is None:
        return KeyStatus()
    return KeyStatus(provider=stored.provider, key_hint=stored.key_hint, verified_at=stored.verified_at)


@router.get("/key", response_model=KeyStatus, response_model_by_alias=True)
async def read_key(
    user: CurrentUser = Depends(get_current_user),
    store: AiKeyStore = Depends(get_ai_key_store),
) -> KeyStatus:
    try:
        return _status(await store.get(user.id))
    except StoreError:
        raise storage_unavailable() from None


@router.post("/key", response_model=KeyStatus, response_model_by_alias=True)
async def save_key(
    body: SaveKeyRequest,
    user: CurrentUser = Depends(get_current_user),
    store: AiKeyStore = Depends(get_ai_key_store),
    make_provider: ProviderFactory = Depends(get_provider_factory),
    cipher: KeyCipher = Depends(get_key_cipher),
    limiter: RateLimiter = Depends(get_rate_limiter),
) -> KeyStatus:
    limiter.check(user.id, "save_key", SAVES_PER_MINUTE)
    api_key = body.api_key.get_secret_value().strip()
    if not KEY_PATTERN.fullmatch(api_key):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail={"kind": "invalid_key"})

    try:
        await make_provider(body.provider, api_key).verify_key()
    except AIError as error:
        code = status.HTTP_400_BAD_REQUEST if error.kind in KEY_PROBLEMS else status.HTTP_502_BAD_GATEWAY
        raise HTTPException(status_code=code, detail={"kind": error.kind.value}) from None

    try:
        stored = await store.save(user.id, body.provider, cipher.encrypt(api_key), key_hint(api_key))
    except StoreError:
        raise storage_unavailable() from None
    return _status(stored)


@router.delete("/key", status_code=status.HTTP_204_NO_CONTENT)
async def remove_key(
    user: CurrentUser = Depends(get_current_user),
    store: AiKeyStore = Depends(get_ai_key_store),
) -> Response:
    try:
        await store.delete(user.id)
    except StoreError:
        raise storage_unavailable() from None
    return Response(status_code=status.HTTP_204_NO_CONTENT)

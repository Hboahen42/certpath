"""Authentication for protected endpoints: the caller's Supabase access token.

The token is checked with the Auth server (GET {SUPABASE_URL}/auth/v1/user), which works whether the project signs
tokens with the shared HS256 secret (the local CLI stack) or asymmetric keys, and keeps no JWT secret in the backend
(https://supabase.com/docs/guides/auth/jwts). A successful check is cached for a short time, keyed by a hash of the
token, so a page making several requests costs one round trip. Tokens are never logged or kept in plain text.
"""
from __future__ import annotations

import hashlib
import time
from collections.abc import Callable
from dataclasses import dataclass, field

import httpx
from fastapi import Depends, Header, HTTPException, status

from app.core.config import Settings, get_settings

CACHE_TTL_SECONDS = 60.0
CACHE_MAX_ENTRIES = 1000
AUTH_TIMEOUT_SECONDS = 5.0


@dataclass(frozen=True)
class CurrentUser:
    """The signed-in student. `token` is kept so later calls can act as them (RLS); it never appears in repr()."""

    id: str
    token: str = field(repr=False)


def unauthorized() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail={"kind": "unauthorized"},
        headers={"WWW-Authenticate": "Bearer"},
    )


def auth_unavailable() -> HTTPException:
    return HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail={"kind": "auth_unavailable"})


def bearer_token(authorization: str | None) -> str | None:
    """`"Bearer abc"` -> `"abc"`; anything else -> None."""
    if not authorization:
        return None
    scheme, _, token = authorization.strip().partition(" ")
    token = token.strip()
    if scheme.lower() != "bearer" or not token or " " in token:
        return None
    return token


class TokenVerifier:
    """Checks access tokens with Supabase Auth and remembers valid ones for `ttl` seconds."""

    def __init__(
        self,
        settings: Settings,
        transport: httpx.AsyncBaseTransport | None = None,
        ttl: float = CACHE_TTL_SECONDS,
        max_entries: int = CACHE_MAX_ENTRIES,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._settings = settings
        self._transport = transport
        self._ttl = ttl
        self._max_entries = max_entries
        self._clock = clock
        self._cache: dict[str, tuple[str, float]] = {}  # sha256(token) -> (user id, expires at)

    async def user_id_for(self, token: str) -> str:
        """The user id the token belongs to. Raises 401 for an invalid token, 503 if Auth can't be reached."""
        key = hashlib.sha256(token.encode()).hexdigest()
        now = self._clock()
        cached = self._cache.get(key)
        if cached and cached[1] > now:
            return cached[0]

        user_id = await self._ask_auth_server(token)
        self._cache.pop(key, None)
        if len(self._cache) >= self._max_entries:
            self._cache.pop(next(iter(self._cache)))  # oldest entry
        self._cache[key] = (user_id, now + self._ttl)
        return user_id

    async def _ask_auth_server(self, token: str) -> str:
        url = f"{self._settings.supabase_url}/auth/v1/user"
        headers = {"apikey": self._settings.supabase_publishable_key, "Authorization": f"Bearer {token}"}
        try:
            async with httpx.AsyncClient(transport=self._transport, timeout=AUTH_TIMEOUT_SECONDS) as client:
                response = await client.get(url, headers=headers)
        except httpx.HTTPError:
            raise auth_unavailable() from None
        if response.status_code in (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN):
            raise unauthorized()
        if response.status_code != status.HTTP_200_OK:
            raise auth_unavailable()
        try:
            user_id = response.json().get("id")
        except ValueError:
            raise auth_unavailable() from None
        if not isinstance(user_id, str) or not user_id:
            raise unauthorized()
        return user_id


_verifier: TokenVerifier | None = None


def get_token_verifier() -> TokenVerifier:
    """The app's shared verifier (one cache per process). Tests override this dependency."""
    global _verifier
    if _verifier is None:
        _verifier = TokenVerifier(get_settings())
    return _verifier


async def get_current_user(
    authorization: str | None = Header(default=None),
    verifier: TokenVerifier = Depends(get_token_verifier),
) -> CurrentUser:
    """FastAPI dependency for protected routes: 401 unless the request carries a valid Supabase access token."""
    token = bearer_token(authorization)
    if token is None:
        raise unauthorized()
    return CurrentUser(id=await verifier.user_id_for(token), token=token)

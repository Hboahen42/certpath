import asyncio

import httpx
import pytest
from fastapi import HTTPException

from app.core.auth import TokenVerifier, bearer_token
from app.core.config import Settings

SETTINGS = Settings(
    supabase_url="http://supabase.test",
    supabase_publishable_key="test-publishable-key",
    allowed_origins=("http://localhost:5173",),
)
USER_ID = "aaaaaaaa-0000-0000-0000-000000000001"


class FakeClock:
    def __init__(self) -> None:
        self.now = 1000.0

    def __call__(self) -> float:
        return self.now


def make_verifier(handler, clock=None):
    calls = []

    def recording(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        return handler(request)

    verifier = TokenVerifier(SETTINGS, transport=httpx.MockTransport(recording), clock=clock or FakeClock())
    return verifier, calls


def ok(_request):
    return httpx.Response(200, json={"id": USER_ID, "email": "student@example.test"})


def status_code_of(coroutine) -> int:
    with pytest.raises(HTTPException) as caught:
        asyncio.run(coroutine)
    return caught.value.status_code


class TestBearerToken:
    def test_reads_the_token(self):
        assert bearer_token("Bearer abc.def.ghi") == "abc.def.ghi"
        assert bearer_token("bearer   abc") == "abc"

    def test_edge_cases_are_rejected(self):
        assert bearer_token(None) is None
        assert bearer_token("") is None
        assert bearer_token("Bearer") is None
        assert bearer_token("Basic abc") is None
        assert bearer_token("Bearer a b") is None


class TestTokenVerifier:
    def test_valid_token_returns_the_user_and_sends_the_right_headers(self):
        verifier, calls = make_verifier(ok)
        assert asyncio.run(verifier.user_id_for("token-1")) == USER_ID
        request = calls[0]
        assert str(request.url) == "http://supabase.test/auth/v1/user"
        assert request.headers["apikey"] == "test-publishable-key"
        assert request.headers["authorization"] == "Bearer token-1"

    def test_a_cached_token_is_checked_once_until_it_expires(self):
        clock = FakeClock()
        verifier, calls = make_verifier(ok, clock)
        asyncio.run(verifier.user_id_for("token-1"))
        asyncio.run(verifier.user_id_for("token-1"))
        assert len(calls) == 1
        clock.now += 61
        asyncio.run(verifier.user_id_for("token-1"))
        assert len(calls) == 2

    def test_edge_case_cache_stays_bounded(self):
        verifier, _ = make_verifier(ok)
        verifier._max_entries = 2
        for token in ("t1", "t2", "t3"):
            asyncio.run(verifier.user_id_for(token))
        assert len(verifier._cache) == 2

    def test_failure_rejected_token_is_401_and_not_cached(self):
        verifier, calls = make_verifier(lambda _r: httpx.Response(401, json={"msg": "invalid JWT"}))
        assert status_code_of(verifier.user_id_for("expired")) == 401
        assert status_code_of(verifier.user_id_for("expired")) == 401
        assert len(calls) == 2

    def test_failure_body_without_a_user_id_is_401(self):
        verifier, _ = make_verifier(lambda _r: httpx.Response(200, json={}))
        assert status_code_of(verifier.user_id_for("odd")) == 401

    def test_failure_auth_server_down_is_503(self):
        verifier, _ = make_verifier(lambda _r: httpx.Response(500))
        assert status_code_of(verifier.user_id_for("t")) == 503

        def unreachable(request):
            raise httpx.ConnectError("connection refused", request=request)

        verifier, _ = make_verifier(unreachable)
        assert status_code_of(verifier.user_id_for("t")) == 503

"""DELETE /api/me (Settings > Account > Delete account). No real Supabase project is contacted."""
import asyncio

import httpx
import pytest
from fastapi.testclient import TestClient

from app.core.auth import get_token_verifier, unauthorized
from app.core.config import Settings
from app.core.rate_limit import RateLimiter, get_rate_limiter
from app.services.account import AccountDeletionError, SupabaseAccountDeleter, get_account_deleter
from main import app

USER_ID = "aaaaaaaa-0000-0000-0000-000000000001"
AUTH = {"Authorization": "Bearer good-token"}
SETTINGS = Settings(
    supabase_url="http://supabase.test",
    supabase_publishable_key="test-publishable-key",
    allowed_origins=("http://localhost:5173",),
)


class FakeVerifier:
    async def user_id_for(self, token: str) -> str:
        if token != "good-token":
            raise unauthorized()
        return USER_ID


class FakeDeleter:
    def __init__(self, fail: bool = False) -> None:
        self.deleted: list[str] = []
        self.fail = fail

    async def delete(self, user_id: str) -> None:
        if self.fail:
            raise AccountDeletionError("Supabase Auth answered 500")
        self.deleted.append(user_id)


@pytest.fixture
def make_client():
    def build(deleter):
        limiter = RateLimiter()
        app.dependency_overrides[get_token_verifier] = lambda: FakeVerifier()
        app.dependency_overrides[get_account_deleter] = lambda: deleter
        app.dependency_overrides[get_rate_limiter] = lambda: limiter
        return TestClient(app)

    yield build
    app.dependency_overrides.clear()


def test_ac_12_7_delete_account_deletes_only_the_signed_in_student(make_client):
    deleter = FakeDeleter()
    response = make_client(deleter).delete("/api/me", headers=AUTH)
    assert response.status_code == 204
    assert deleter.deleted == [USER_ID]


def test_failure_delete_account_needs_a_signed_in_student(make_client):
    deleter = FakeDeleter()
    client = make_client(deleter)
    assert client.delete("/api/me").status_code == 401
    assert client.delete("/api/me", headers={"Authorization": "Bearer nope"}).status_code == 401
    assert deleter.deleted == []


def test_ac_12_8_delete_account_without_a_secret_key_is_503(make_client):
    response = make_client(None).delete("/api/me", headers=AUTH)
    assert response.status_code == 503
    assert response.json() == {"detail": {"kind": "account_deletion_unavailable"}}


def test_failure_supabase_error_is_502_with_only_the_kind(make_client):
    response = make_client(FakeDeleter(fail=True)).delete("/api/me", headers=AUTH)
    assert response.status_code == 502
    assert response.json() == {"detail": {"kind": "unavailable"}}


def test_edge_case_delete_account_is_rate_limited(make_client):
    client = make_client(FakeDeleter())
    for _ in range(3):
        assert client.delete("/api/me", headers=AUTH).status_code == 204
    limited = client.delete("/api/me", headers=AUTH)
    assert limited.status_code == 429 and limited.json() == {"detail": {"kind": "too_many_requests"}}


# ---------- the Supabase call ----------

def run_delete(secret_key: str, status: int):
    calls = []

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        return httpx.Response(status)

    deleter = SupabaseAccountDeleter(SETTINGS, secret_key, transport=httpx.MockTransport(handler))
    asyncio.run(deleter.delete(USER_ID))
    return calls


def test_new_secret_key_goes_only_in_the_apikey_header():
    [request] = run_delete("sb_secret_test", 200)
    assert request.method == "DELETE"
    assert str(request.url) == f"http://supabase.test/auth/v1/admin/users/{USER_ID}"
    assert request.headers["apikey"] == "sb_secret_test"
    assert "authorization" not in request.headers


def test_edge_case_legacy_service_role_jwt_also_goes_in_authorization():
    [request] = run_delete("eyJlegacy.jwt.key", 200)
    assert request.headers["apikey"] == "eyJlegacy.jwt.key"
    assert request.headers["authorization"] == "Bearer eyJlegacy.jwt.key"


def test_edge_case_an_already_deleted_user_counts_as_done():
    run_delete("sb_secret_test", 404)  # no exception


@pytest.mark.parametrize("status", [401, 403, 500])
def test_failure_rejected_or_failed_deletion_raises_without_the_key(status):
    with pytest.raises(AccountDeletionError) as raised:
        run_delete("sb_secret_test", status)
    assert "sb_secret_test" not in str(raised.value)


def test_failure_unreachable_supabase_raises():
    def handler(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("down")

    deleter = SupabaseAccountDeleter(SETTINGS, "sb_secret_test", transport=httpx.MockTransport(handler))
    with pytest.raises(AccountDeletionError):
        asyncio.run(deleter.delete(USER_ID))

"""POST/GET/DELETE /api/ai/key with fakes for auth, storage and providers (no database, no AI calls)."""
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from app.core.auth import CurrentUser, get_current_user, get_token_verifier, unauthorized
from app.core.crypto import get_key_cipher
from app.core.rate_limit import RateLimiter, get_rate_limiter
from app.services.ai.base import AIError, AIErrorKind
from app.services.ai.factory import get_provider_factory
from app.services.ai_key_store import StoredKey, StoreError, get_ai_key_store
from main import app

USER = CurrentUser(id="aaaaaaaa-0000-0000-0000-000000000001", token="student-token")
GOOD_KEY = "sk-ant-api03-GOODkeyGOODkeyGOODkeyGOOD-7Q2x"
BAD_KEY = "sk-ant-api03-BADkeyBADkeyBADkeyBADkeyBAD-zzzz"
BROKE_KEY = "sk-proj-NOcreditNOcreditNOcreditNOcredit-9999"
FLAKY_KEY = "sk-ant-api03-FLAKYflakyFLAKYflakyFLAKY-0000"


class MemoryStore:
    def __init__(self, fail=False):
        self.rows = {}
        self.fail = fail

    async def get(self, user_id):
        if self.fail:
            raise StoreError("x")
        return self.rows.get(user_id)

    async def save(self, user_id, provider, key_ciphertext, key_hint):
        if self.fail:
            raise StoreError("x")
        self.rows[user_id] = StoredKey(provider, key_ciphertext, key_hint, datetime(2026, 12, 2, tzinfo=timezone.utc))
        return self.rows[user_id]

    async def delete(self, user_id):
        if self.fail:
            raise StoreError("x")
        self.rows.pop(user_id, None)


class FakeProvider:
    def __init__(self, name, api_key):
        self.name, self.api_key, self.model = name, api_key, "fake-model"

    async def verify_key(self):
        failures = {BAD_KEY: AIErrorKind.INVALID_KEY, BROKE_KEY: AIErrorKind.BILLING, FLAKY_KEY: AIErrorKind.UNAVAILABLE}
        if self.api_key in failures:
            raise AIError(failures[self.api_key])


@pytest.fixture
def env():
    store = MemoryStore()
    verified = []

    def factory(name, api_key):
        verified.append((name, api_key))
        return FakeProvider(name, api_key)

    app.dependency_overrides[get_current_user] = lambda: USER
    app.dependency_overrides[get_ai_key_store] = lambda: store
    app.dependency_overrides[get_provider_factory] = lambda: factory
    app.dependency_overrides[get_rate_limiter] = lambda: limiter
    limiter = RateLimiter()
    yield TestClient(app), store, verified
    app.dependency_overrides.clear()


def save(client, key, provider="anthropic"):
    return client.post("/api/ai/key", json={"provider": provider, "apiKey": key})


def test_ac_6_4_save_tests_encrypts_and_returns_the_hint_only(env):
    client, store, verified = env
    response = save(client, GOOD_KEY)
    assert response.status_code == 200
    assert response.json() == {"provider": "anthropic", "keyHint": "7Q2x", "verifiedAt": "2026-12-02T00:00:00Z"}
    assert GOOD_KEY not in response.text
    stored = store.rows[USER.id]
    assert stored.key_ciphertext != GOOD_KEY and GOOD_KEY not in stored.key_ciphertext
    assert get_key_cipher().decrypt(stored.key_ciphertext) == GOOD_KEY
    assert verified == [("anthropic", GOOD_KEY)]


def test_get_and_delete(env):
    client, store, _ = env
    assert client.get("/api/ai/key").json() == {"provider": None, "keyHint": None, "verifiedAt": None}
    save(client, GOOD_KEY, provider="openai")
    status_body = client.get("/api/ai/key").json()
    assert status_body["provider"] == "openai" and status_body["keyHint"] == "7Q2x"
    assert "Ciphertext" not in str(status_body) and "ciphertext" not in str(status_body)
    assert client.delete("/api/ai/key").status_code == 204
    assert client.get("/api/ai/key").json()["provider"] is None


def test_edge_case_replacing_a_key_overwrites_it(env):
    client, store, _ = env
    save(client, GOOD_KEY, provider="anthropic")
    other = "sk-proj-ANOTHERvalidKEYanotherVALIDkey-abcd"
    assert save(client, other, provider="openai").json()["keyHint"] == "abcd"
    assert store.rows[USER.id].provider == "openai"


@pytest.mark.parametrize("key, status, kind", [
    (BAD_KEY, 400, "invalid_key"),
    (BROKE_KEY, 400, "billing"),
    (FLAKY_KEY, 502, "unavailable"),
])
def test_failure_provider_rejection_saves_nothing(env, key, status, kind):
    client, store, _ = env
    response = save(client, key)
    assert response.status_code == status
    assert response.json() == {"detail": {"kind": kind}}
    assert key not in response.text
    assert store.rows == {}


@pytest.mark.parametrize("key", ["short", "has spaces in the middle of the key 12345", "sk-ant-ünïcode-keyvaluekeyvalue"])
def test_failure_malformed_key_is_rejected_before_calling_the_provider(env, key):
    client, store, verified = env
    response = save(client, key)
    assert response.status_code == 400 and response.json() == {"detail": {"kind": "invalid_key"}}
    assert verified == [] and store.rows == {}


def test_failure_invalid_body_does_not_echo_the_key(env):
    client, _, verified = env
    response = client.post("/api/ai/key", json={"provider": "gemini", "apiKey": GOOD_KEY})
    assert response.status_code == 422
    assert response.json() == {"detail": {"kind": "invalid_request", "fields": ["provider"]}}
    assert GOOD_KEY not in response.text
    extra = client.post("/api/ai/key", json={"provider": "anthropic", "apiKey": GOOD_KEY, "note": "x"})
    assert extra.status_code == 422 and GOOD_KEY not in extra.text
    assert verified == []


def test_failure_storage_problem_is_503_with_no_details(env):
    client, _, _ = env
    app.dependency_overrides[get_ai_key_store] = lambda: MemoryStore(fail=True)
    assert client.get("/api/ai/key").json() == {"detail": {"kind": "storage_unavailable"}}
    assert save(client, GOOD_KEY).status_code == 503


def test_ac_6_6_failure_rate_limited_after_five_saves_a_minute(env):
    client, _, _ = env
    for _ in range(5):
        save(client, BAD_KEY)
    response = save(client, GOOD_KEY)
    assert response.status_code == 429 and response.json() == {"detail": {"kind": "too_many_requests"}}


def test_ac_6_5_failure_requires_a_signed_in_student():
    class RejectAll:
        async def user_id_for(self, token):
            raise unauthorized()

    app.dependency_overrides[get_token_verifier] = lambda: RejectAll()
    try:
        client = TestClient(app)
        assert client.get("/api/ai/key").status_code == 401
        assert client.post("/api/ai/key", json={"provider": "anthropic", "apiKey": GOOD_KEY}).status_code == 401
        assert client.delete("/api/ai/key", headers={"Authorization": "Bearer x"}).status_code == 401
    finally:
        app.dependency_overrides.clear()

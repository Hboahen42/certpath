import pytest
from fastapi.testclient import TestClient

from app.core.auth import get_token_verifier, unauthorized
from main import app

USER_ID = "aaaaaaaa-0000-0000-0000-000000000001"


class FakeVerifier:
    async def user_id_for(self, token: str) -> str:
        if token != "good-token":
            raise unauthorized()
        return USER_ID


@pytest.fixture
def client():
    app.dependency_overrides[get_token_verifier] = lambda: FakeVerifier()
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_me_returns_the_signed_in_user(client):
    response = client.get("/api/me", headers={"Authorization": "Bearer good-token"})
    assert response.status_code == 200
    assert response.json() == {"userId": USER_ID}


def test_failure_without_or_with_a_bad_token_is_401(client):
    missing = client.get("/api/me")
    assert missing.status_code == 401
    assert missing.json() == {"detail": {"kind": "unauthorized"}}
    assert client.get("/api/me", headers={"Authorization": "Bearer nope"}).status_code == 401


def test_health_stays_public(client):
    assert client.get("/health").json() == {"status": "ok", "app": "CertPath"}


def test_edge_case_cors_allows_only_the_configured_origin(client):
    preflight = {"Access-Control-Request-Method": "GET", "Access-Control-Request-Headers": "authorization"}
    allowed = client.options("/api/me", headers={"Origin": "http://localhost:5173", **preflight})
    assert allowed.headers.get("access-control-allow-origin") == "http://localhost:5173"
    blocked = client.options("/api/me", headers={"Origin": "https://evil.example", **preflight})
    assert "access-control-allow-origin" not in blocked.headers

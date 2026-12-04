"""Provider key checks and error mapping. No network: SDK clients are replaced by fakes that raise real SDK errors."""
import asyncio
import logging

import anthropic
import httpx2
import openai
import pytest

from app.services.ai.anthropic_provider import AnthropicProvider, map_anthropic_error
from app.services.ai.base import AIError, AIErrorKind
from app.services.ai.openai_provider import OpenAIProvider, map_openai_error

ANTHROPIC_URL = "https://api.anthropic.com/v1/messages"
OPENAI_URL = "https://api.openai.com/v1/responses"
LEAKY_MESSAGE = "provider says: request body was {...sk-secret-looking-text...}"


def status_error(module, cls, status_code, url, body=None):
    request = httpx2.Request("POST", url)
    response = httpx2.Response(status_code, request=request, json=body or {})
    return getattr(module, cls)(LEAKY_MESSAGE, response=response, body=body)


class FakeCall:
    """Stands in for `client.messages.create` / `client.responses.create`: records kwargs, raises or returns."""

    def __init__(self, error=None):
        self.error = error
        self.kwargs = None

    async def __call__(self, **kwargs):
        self.kwargs = kwargs
        if self.error:
            raise self.error
        return object()


class FakeAnthropicClient:
    def __init__(self, error=None):
        self.messages = type("Messages", (), {})()
        self.messages.create = FakeCall(error)


class FakeOpenAIClient:
    def __init__(self, error=None):
        self.responses = type("Responses", (), {})()
        self.responses.create = FakeCall(error)


# ---------- Anthropic ----------

@pytest.mark.parametrize("error, kind", [
    (status_error(anthropic, "AuthenticationError", 401, ANTHROPIC_URL), AIErrorKind.INVALID_KEY),
    (status_error(anthropic, "PermissionDeniedError", 403, ANTHROPIC_URL), AIErrorKind.NO_ACCESS),
    (status_error(anthropic, "NotFoundError", 404, ANTHROPIC_URL), AIErrorKind.NO_ACCESS),
    (status_error(anthropic, "PaymentRequiredError", 402, ANTHROPIC_URL), AIErrorKind.BILLING),
    (status_error(anthropic, "RateLimitError", 429, ANTHROPIC_URL), AIErrorKind.RATE_LIMITED),
    (status_error(anthropic, "OverloadedError", 529, ANTHROPIC_URL), AIErrorKind.UNAVAILABLE),
    (status_error(anthropic, "InternalServerError", 500, ANTHROPIC_URL), AIErrorKind.UNAVAILABLE),
    (status_error(anthropic, "BadRequestError", 400, ANTHROPIC_URL), AIErrorKind.UNAVAILABLE),
    (anthropic.APIConnectionError(request=httpx2.Request("POST", ANTHROPIC_URL)), AIErrorKind.UNAVAILABLE),
    (anthropic.APITimeoutError(httpx2.Request("POST", ANTHROPIC_URL)), AIErrorKind.UNAVAILABLE),
    (ValueError("unexpected"), AIErrorKind.UNAVAILABLE),
])
def test_anthropic_errors_map_to_kinds(error, kind):
    assert map_anthropic_error(error) == kind


def test_anthropic_verify_sends_a_tiny_request_with_the_configured_model():
    client = FakeAnthropicClient()
    asyncio.run(AnthropicProvider("sk-ant-test", "claude-opus-5-5", client=client).verify_key())
    sent = client.messages.create.kwargs
    assert sent["model"] == "claude-opus-5-5"
    assert sent["max_tokens"] == 16
    assert sent["messages"] == [{"role": "user", "content": "ping"}]


def test_anthropic_verify_failure_raises_the_kind_and_logs_no_provider_text(caplog):
    client = FakeAnthropicClient(status_error(anthropic, "AuthenticationError", 401, ANTHROPIC_URL))
    with caplog.at_level(logging.INFO), pytest.raises(AIError) as caught:
        asyncio.run(AnthropicProvider("sk-ant-test", "claude-opus-5-5", client=client).verify_key())
    assert caught.value.kind == AIErrorKind.INVALID_KEY
    assert caught.value.__cause__ is None
    assert "sk-secret" not in caplog.text and "invalid_key" in caplog.text


def test_anthropic_real_client_uses_the_official_url_and_the_given_key_only():
    provider = AnthropicProvider("sk-ant-explicit-key", "claude-opus-5-5")
    assert str(provider._client.base_url).rstrip("/") == "https://api.anthropic.com"
    assert provider._client.api_key == "sk-ant-explicit-key"


# ---------- OpenAI ----------

@pytest.mark.parametrize("error, kind", [
    (status_error(openai, "AuthenticationError", 401, OPENAI_URL), AIErrorKind.INVALID_KEY),
    (status_error(openai, "PermissionDeniedError", 403, OPENAI_URL), AIErrorKind.NO_ACCESS),
    (status_error(openai, "NotFoundError", 404, OPENAI_URL), AIErrorKind.NO_ACCESS),
    (status_error(openai, "RateLimitError", 429, OPENAI_URL, {"type": "requests", "code": "rate_limit_exceeded"}),
     AIErrorKind.RATE_LIMITED),
    (status_error(openai, "RateLimitError", 429, OPENAI_URL, {"type": "insufficient_quota", "code": "credit_balance_exhausted"}),
     AIErrorKind.BILLING),
    (status_error(openai, "RateLimitError", 429, OPENAI_URL, {"type": "insufficient_quota", "code": None}),
     AIErrorKind.BILLING),
    (status_error(openai, "RateLimitError", 429, OPENAI_URL, {"type": "x", "code": "project_spend_limit_exceeded"}),
     AIErrorKind.BILLING),
    (status_error(openai, "InternalServerError", 503, OPENAI_URL), AIErrorKind.UNAVAILABLE),
    (openai.APIConnectionError(request=httpx2.Request("POST", OPENAI_URL)), AIErrorKind.UNAVAILABLE),
    (RuntimeError("unexpected"), AIErrorKind.UNAVAILABLE),
])
def test_openai_errors_map_to_kinds(error, kind):
    assert map_openai_error(error) == kind


def test_openai_verify_sends_a_tiny_request_with_the_configured_model():
    client = FakeOpenAIClient()
    asyncio.run(OpenAIProvider("sk-test", "gpt-6.2-astra", client=client).verify_key())
    sent = client.responses.create.kwargs
    assert sent == {"model": "gpt-6.2-astra", "input": "ping", "max_output_tokens": 16, "timeout": 30.0}


def test_openai_verify_failure_raises_billing_without_the_provider_text(caplog):
    client = FakeOpenAIClient(
        status_error(openai, "RateLimitError", 429, OPENAI_URL, {"type": "insufficient_quota", "code": "insufficient_quota"})
    )
    with caplog.at_level(logging.INFO), pytest.raises(AIError) as caught:
        asyncio.run(OpenAIProvider("sk-test", "gpt-6.2-astra", client=client).verify_key())
    assert caught.value.kind == AIErrorKind.BILLING
    assert "sk-secret" not in caplog.text


def test_openai_real_client_uses_the_official_url_and_the_given_key_only():
    provider = OpenAIProvider("sk-explicit-key", "gpt-6.2-astra")
    assert str(provider._client.base_url).rstrip("/") == "https://api.openai.com/v1"
    assert provider._client.api_key == "sk-explicit-key"

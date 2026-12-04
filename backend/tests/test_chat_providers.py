"""chat() for both providers with fake SDK clients (no network). Responses are SimpleNamespace objects shaped like the
SDK's (block/item `type` fields as in anthropic.types.beta / openai.types.responses)."""
import asyncio
from types import SimpleNamespace as NS

import anthropic
import httpx2
import openai
import pytest

from app.schemas.chat import ChatTurn
from app.services.ai.anthropic_provider import FALLBACK_BETA, AnthropicProvider
from app.services.ai.base import MAX_CHAT_SOURCES, AIError, AIErrorKind
from app.services.ai.openai_provider import OpenAIProvider

TURNS = [ChatTurn(role="user", content="Which certification first?"),
         ChatTurn(role="assistant", content="Security+ is a good start."),
         ChatTurn(role="user", content="How long does it take?")]
HISTORY = [{"role": turn.role, "content": turn.content} for turn in TURNS]


class Recorder:
    def __init__(self, *results):
        self.results = list(results)
        self.calls = []

    async def __call__(self, **kwargs):
        self.calls.append(kwargs)
        result = self.results.pop(0)
        if isinstance(result, Exception):
            raise result
        return result


def text(value, citations=()):
    return NS(type="text", text=value, citations=list(citations))


def cite(url, title="Page"):
    return NS(type="web_search_result_location", url=url, title=title)


def tool_use():
    return NS(type="server_tool_use", id="srv_1", name="web_search", input={"query": "x"})


def search_result(*urls):
    return NS(type="web_search_tool_result", content=[NS(type="web_search_result", url=u, title=f"T {u}") for u in urls])


def claude(*responses):
    client = NS(beta=NS(messages=NS(create=Recorder(*responses))))
    return AnthropicProvider("sk-ant-test", "claude-opus-5-5", client=client), client


# ---------- Claude ----------

def test_claude_chat_returns_the_answer_after_the_search_with_cited_sources():
    response = NS(stop_reason="end_turn", content=[
        text("Let me look that up."), tool_use(), search_result("https://a.example", "https://b.example"),
        text("Most students need "), text("6 to 8 weeks", citations=[cite("https://www.comptia.org/sec", "Security+")]),
        text(" of study."),
    ])
    provider, client = claude(response)
    reply = asyncio.run(provider.chat("SYSTEM", TURNS))
    assert reply.reply == "Most students need 6 to 8 weeks of study."
    assert [s.model_dump() for s in reply.sources] == [{"url": "https://www.comptia.org/sec", "title": "Security+"}]
    call = client.beta.messages.create.calls[0]
    assert call["system"] == "SYSTEM" and call["messages"] == HISTORY and call["max_tokens"] == 4000
    assert call["tools"][0]["type"] == "web_search_20260209" and call["tools"][0]["max_uses"] == 3
    assert call["betas"] == [FALLBACK_BETA] and call["fallbacks"] == "default"


def test_claude_chat_pause_turn_resends_everything_so_far():
    paused = NS(stop_reason="pause_turn", content=[tool_use(), search_result("https://a.example")])
    done = NS(stop_reason="end_turn", content=[text("About six weeks.")])
    provider, client = claude(paused, done)
    reply = asyncio.run(provider.chat("SYSTEM", TURNS))
    assert reply.reply == "About six weeks."
    second = client.beta.messages.create.calls[1]["messages"]
    assert second[:3] == HISTORY and second[3] == {"role": "assistant", "content": paused.content}
    # No citations: the search results are shown instead.
    assert [s.url for s in reply.sources] == ["https://a.example"]


def test_edge_case_claude_chat_without_search_and_source_limits():
    many = [f"https://site{i}.example" for i in range(10)]
    response = NS(stop_reason="end_turn", content=[search_result("javascript:alert(1)", *many), text("Answer.")])
    provider, _ = claude(response)
    reply = asyncio.run(provider.chat("SYSTEM", TURNS))
    assert [s.url for s in reply.sources] == many[:MAX_CHAT_SOURCES]  # http(s) only, at most 6

    no_search, _ = claude(NS(stop_reason="end_turn", content=[text("Hi! "), text("Ask me anything.")]))
    plain = asyncio.run(no_search.chat("SYSTEM", TURNS))
    assert plain.reply == "Hi! Ask me anything." and plain.sources == []


@pytest.mark.parametrize("result, kind", [
    (NS(stop_reason="refusal", content=[]), AIErrorKind.REFUSED),
    (NS(stop_reason="end_turn", content=[tool_use(), search_result("https://a.example")]), AIErrorKind.BAD_OUTPUT),
    (anthropic.AuthenticationError("bad key", body=None, response=httpx2.Response(
        401, request=httpx2.Request("POST", "https://api.anthropic.com/v1/messages"))), AIErrorKind.INVALID_KEY),
])
def test_failure_claude_chat_errors(result, kind):
    provider, _ = claude(result)
    with pytest.raises(AIError) as caught:
        asyncio.run(provider.chat("SYSTEM", TURNS))
    assert caught.value.kind == kind


# ---------- ChatGPT ----------

def chatgpt(result):
    client = NS(responses=NS(create=Recorder(result)))
    return OpenAIProvider("sk-test", "gpt-6.2-astra", client=client), client


def message(*parts):
    return NS(type="message", content=list(parts))


def output_text(value, *urls):
    return NS(type="output_text", text=value, annotations=[NS(type="url_citation", url=u, title=f"T {u}") for u in urls])


def test_chatgpt_chat_sends_system_and_turns_and_returns_cited_sources():
    response = NS(output=[
        NS(type="web_search_call", action=NS(type="search", sources=[NS(type="url", url="https://found.example")])),
        message(output_text("About six weeks.", "https://www.comptia.org/sec", "https://www.comptia.org/sec")),
    ])
    provider, client = chatgpt(response)
    reply = asyncio.run(provider.chat("SYSTEM", TURNS))
    assert reply.reply == "About six weeks."
    assert [s.url for s in reply.sources] == ["https://www.comptia.org/sec"]  # cited, deduplicated
    call = client.responses.create.calls[0]
    assert call["instructions"] == "SYSTEM" and call["input"] == HISTORY
    assert call["tools"][0]["type"] == "web_search" and call["include"] == ["web_search_call.action.sources"]


def test_edge_case_chatgpt_chat_without_citations_shows_search_sources():
    response = NS(output=[
        NS(type="web_search_call", action=NS(type="search", sources=[NS(type="url", url="https://found.example")])),
        message(output_text("Part one.")), message(output_text("Part two.")),
    ])
    provider, _ = chatgpt(response)
    reply = asyncio.run(provider.chat("SYSTEM", TURNS))
    assert reply.reply == "Part one.\n\nPart two." and [s.url for s in reply.sources] == ["https://found.example"]


@pytest.mark.parametrize("result, kind", [
    (NS(output=[message(NS(type="refusal", refusal="no"))]), AIErrorKind.REFUSED),
    (NS(output=[]), AIErrorKind.BAD_OUTPUT),
    (openai.APIConnectionError(request=httpx2.Request("POST", "https://api.openai.com/v1/responses")),
     AIErrorKind.UNAVAILABLE),
])
def test_failure_chatgpt_chat_errors(result, kind):
    provider, _ = chatgpt(result)
    with pytest.raises(AIError) as caught:
        asyncio.run(provider.chat("SYSTEM", TURNS))
    assert caught.value.kind == kind

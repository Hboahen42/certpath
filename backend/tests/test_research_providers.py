"""research_course for both providers with fake SDK clients (no network). Responses are SimpleNamespace objects shaped
like the SDK's (block/item `type` fields and attributes as in anthropic.types.beta / openai.types.responses)."""
import asyncio
from types import SimpleNamespace as NS

import anthropic
import httpx2
import pytest

from app.schemas.research import CertificationMatch, CourseResearch
from app.services.ai.anthropic_provider import FALLBACK_BETA, AnthropicProvider
from app.services.ai.base import AIError, AIErrorKind
from app.services.ai.openai_provider import OpenAIProvider

RESEARCH = CourseResearch(matches=[CertificationMatch(
    slug="comptia-security-plus", name="Security+", issuer="CompTIA", level="entry", field="cybersecurity",
    strength="core", reason="Covers security basics.", other_related_courses=[],
    source_urls=["https://www.comptia.org/sec"],
)])


class Recorder:
    """An async callable returning (or raising) the next queued item, recording kwargs."""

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


def search_result(*urls):
    return NS(type="web_search_tool_result", content=[NS(type="web_search_result", url=u, title=f"T {u}") for u in urls])


def anthropic_provider(search_calls, parse_result):
    client = NS(beta=NS(messages=NS(create=Recorder(*search_calls))), messages=NS(parse=Recorder(parse_result)))
    return AnthropicProvider("sk-ant-test", "claude-opus-5-5", client=client), client


def parsed(output=RESEARCH, stop_reason="end_turn"):
    return NS(stop_reason=stop_reason, parsed_output=output)


# ---------- Anthropic ----------

def test_anthropic_two_steps_collect_sources_and_extract():
    first = NS(stop_reason="end_turn", content=[
        search_result("https://www.comptia.org/sec"),
        text("Security+ fits.", citations=[NS(type="web_search_result_location", url="https://semo.edu/cy201", title="CY 201")]),
    ])
    provider, client = anthropic_provider([first], parsed())
    outcome = asyncio.run(provider.research_course("CY201", "Intro to Cybersecurity"))
    assert outcome.research == RESEARCH
    assert outcome.sources == {"https://www.comptia.org/sec": "T https://www.comptia.org/sec", "https://semo.edu/cy201": "CY 201"}
    search = client.beta.messages.create.calls[0]
    assert search["betas"] == [FALLBACK_BETA] and search["fallbacks"] == "default"
    assert search["tools"][0]["type"] == "web_search_20260209" and search["tools"][0]["max_uses"] == 5
    extract = client.messages.parse.calls[0]
    assert extract["output_format"] is CourseResearch and "tools" not in extract
    assert "Security+ fits." in extract["messages"][0]["content"]


def test_anthropic_pause_turn_is_continued_with_the_assistant_content():
    paused = NS(stop_reason="pause_turn", content=[text("Part one.")])
    done = NS(stop_reason="end_turn", content=[text("Part two.")])
    provider, client = anthropic_provider([paused, done], parsed())
    asyncio.run(provider.research_course("CY201", "Intro"))
    second = client.beta.messages.create.calls[1]["messages"]
    assert second[1] == {"role": "assistant", "content": paused.content} and len(second) == 2
    assert "Part one." in client.messages.parse.calls[0]["messages"][0]["content"]


def test_edge_case_a_failed_search_is_ignored_and_fallback_rejection_retries_without_it():
    request = httpx2.Request("POST", "https://api.anthropic.com/v1/messages")
    rejected = anthropic.BadRequestError("beta not enabled", response=httpx2.Response(400, request=request), body=None)
    search_error = NS(type="web_search_tool_result", content=NS(type="web_search_tool_result_error", error_code="max_uses_exceeded"))
    ok = NS(stop_reason="end_turn", content=[search_error, text("Notes without sources.")])
    provider, client = anthropic_provider([rejected, ok], parsed())
    outcome = asyncio.run(provider.research_course("CY201", "Intro"))
    assert outcome.sources == {}
    assert "betas" not in client.beta.messages.create.calls[1]


@pytest.mark.parametrize("search, parse_result, kind", [
    ([NS(stop_reason="refusal", content=[])], parsed(), AIErrorKind.REFUSED),
    ([NS(stop_reason="end_turn", content=[])], parsed(), AIErrorKind.BAD_OUTPUT),
    ([NS(stop_reason="end_turn", content=[text("notes")])], parsed(stop_reason="refusal"), AIErrorKind.REFUSED),
    ([NS(stop_reason="end_turn", content=[text("notes")])], parsed(output=None), AIErrorKind.BAD_OUTPUT),
    ([NS(stop_reason="end_turn", content=[text("notes")])], parsed(stop_reason="max_tokens"), AIErrorKind.BAD_OUTPUT),
])
def test_failure_anthropic_refusals_and_bad_output(search, parse_result, kind):
    provider, _ = anthropic_provider(search, parse_result)
    with pytest.raises(AIError) as caught:
        asyncio.run(provider.research_course("CY201", "Intro"))
    assert caught.value.kind == kind


def test_failure_anthropic_sdk_errors_are_mapped():
    request = httpx2.Request("POST", "https://api.anthropic.com/v1/messages")
    error = anthropic.PaymentRequiredError("no credit", response=httpx2.Response(402, request=request), body=None)
    provider, _ = anthropic_provider([error], parsed())
    with pytest.raises(AIError) as caught:
        asyncio.run(provider.research_course("CY201", "Intro"))
    assert caught.value.kind == AIErrorKind.BILLING


# ---------- OpenAI ----------

def openai_response(*items):
    return NS(output=list(items))


def openai_provider(create_result, parse_result):
    client = NS(responses=NS(create=Recorder(create_result), parse=Recorder(parse_result)))
    return OpenAIProvider("sk-test", "gpt-6.2-astra", client=client), client


def test_openai_two_steps_collect_sources_and_extract():
    search = openai_response(
        NS(type="web_search_call", action=NS(type="search", sources=[NS(type="url", url="https://www.comptia.org/sec")])),
        NS(type="web_search_call", action=NS(type="open_page", url="https://semo.edu/cy201")),
        NS(type="message", content=[NS(type="output_text", text="Security+ fits.", annotations=[
            NS(type="url_citation", url="https://www.comptia.org/sec", title="CompTIA Security+"),
        ])]),
    )
    provider, client = openai_provider(search, NS(output=[], output_parsed=RESEARCH))
    outcome = asyncio.run(provider.research_course("CY201", "Intro"))
    assert outcome.research == RESEARCH
    assert outcome.sources == {"https://www.comptia.org/sec": "CompTIA Security+", "https://semo.edu/cy201": ""}
    create = client.responses.create.calls[0]
    assert create["tools"] == [{"type": "web_search", "search_context_size": "medium"}]
    assert create["include"] == ["web_search_call.action.sources"]
    assert client.responses.parse.calls[0]["text_format"] is CourseResearch


@pytest.mark.parametrize("search, parse_result, kind", [
    (openai_response(NS(type="message", content=[NS(type="refusal", refusal="no")])), None, AIErrorKind.REFUSED),
    (openai_response(), None, AIErrorKind.BAD_OUTPUT),
    (openai_response(NS(type="message", content=[NS(type="output_text", text="notes", annotations=[])])),
     NS(output=[NS(type="message", content=[NS(type="refusal", refusal="no")])], output_parsed=None), AIErrorKind.REFUSED),
    (openai_response(NS(type="message", content=[NS(type="output_text", text="notes", annotations=[])])),
     NS(output=[], output_parsed=None), AIErrorKind.BAD_OUTPUT),
])
def test_failure_openai_refusals_and_bad_output(search, parse_result, kind):
    provider, _ = openai_provider(search, parse_result)
    with pytest.raises(AIError) as caught:
        asyncio.run(provider.research_course("CY201", "Intro"))
    assert caught.value.kind == kind


# ---------- Model choice: lookups on the cheaper research model, chat on the main one ----------

def test_lookups_use_the_research_model_and_chat_the_main_model():
    from app.schemas.chat import ChatTurn
    turns = [ChatTurn(role="user", content="Hi")]

    search = NS(stop_reason="end_turn", content=[text("notes")])
    answer = NS(stop_reason="end_turn", content=[text("Hello.")])
    client = NS(beta=NS(messages=NS(create=Recorder(search, answer))), messages=NS(parse=Recorder(parsed())))
    claude = AnthropicProvider("sk-ant-test", "claude-opus-5-5", client=client, research_model="claude-sonnet-5-5")
    asyncio.run(claude.research_course("CY201", "Intro"))
    asyncio.run(claude.chat("SYSTEM", turns))
    assert [call["model"] for call in client.beta.messages.create.calls] == ["claude-sonnet-5-5", "claude-opus-5-5"]
    assert client.messages.parse.calls[0]["model"] == "claude-sonnet-5-5"

    notes = openai_response(NS(type="message", content=[NS(type="output_text", text="notes", annotations=[])]))
    reply = openai_response(NS(type="message", content=[NS(type="output_text", text="Hello.", annotations=[])]))
    oa_client = NS(responses=NS(create=Recorder(notes, reply), parse=Recorder(NS(output=[], output_parsed=RESEARCH))))
    chatgpt = OpenAIProvider("sk-test", "gpt-6.2-astra", client=oa_client, research_model="gpt-5.4-mini")
    asyncio.run(chatgpt.research_course("CY201", "Intro"))
    asyncio.run(chatgpt.chat("SYSTEM", turns))
    assert [call["model"] for call in oa_client.responses.create.calls] == ["gpt-5.4-mini", "gpt-6.2-astra"]
    assert oa_client.responses.parse.calls[0]["model"] == "gpt-5.4-mini"


def test_edge_case_without_a_research_model_lookups_use_the_main_model():
    provider, client = anthropic_provider([NS(stop_reason="end_turn", content=[text("notes")])], parsed())
    asyncio.run(provider.research_course("CY201", "Intro"))
    assert provider.research_model == "claude-opus-5-5"
    assert client.beta.messages.create.calls[0]["model"] == "claude-opus-5-5"

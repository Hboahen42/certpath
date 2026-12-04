"""ChatGPT (OpenAI) with the student's own API key.

The key and the official API address are passed explicitly; config.py refuses to start with OPENAI_BASE_URL,
OPENAI_ORG_ID or OPENAI_PROJECT_ID set, so the SDK can't send a student's key elsewhere or attach the server's
organization to their requests.

Research is two calls (combining web search and structured outputs isn't documented):
  1. Responses API + web_search: notes + every source URL (search sources and url_citation annotations)
  2. responses.parse(text_format=CourseResearch) on the notes, with no tools
"""
from __future__ import annotations

import logging

import openai
import pydantic

from app.schemas.chat import ChatReply, ChatTurn
from app.schemas.research import CourseResearch
from app.services.ai.base import AIError, AIErrorKind, ProviderName, ResearchOutcome, chat_sources
from app.services.ai.prompts import extraction_prompt, research_prompt

logger = logging.getLogger(__name__)

API_BASE_URL = "https://api.openai.com/v1"
VERIFY_TIMEOUT_SECONDS = 30.0
RESEARCH_TIMEOUT_SECONDS = 180.0
# Reasoning models spend part of max_output_tokens on reasoning, so research gets more room than the final text needs.
RESEARCH_MAX_OUTPUT_TOKENS = 8000
EXTRACTION_MAX_OUTPUT_TOKENS = 4000
WEB_SEARCH_TOOL = {"type": "web_search", "search_context_size": "medium"}
CHAT_WEB_SEARCH_TOOL = {"type": "web_search", "search_context_size": "low"}  # chat: quicker, cheaper searches
CHAT_MAX_OUTPUT_TOKENS = 8000  # includes reasoning tokens

# 429 codes that mean "no credit / spend limit" (https://developers.openai.com/api/docs/guides/error-codes):
# retrying won't help, the student has to fix billing.
BILLING_CODES = frozenset({
    "insufficient_quota",
    "credit_balance_exhausted",
    "organization_spend_limit_exceeded",
    "project_spend_limit_exceeded",
    "api_key_spend_limit_exceeded",
    "organization_usage_limit_exceeded",
})


def map_openai_error(error: Exception) -> AIErrorKind:
    """SDK exception -> AIErrorKind (most specific first; uses the error's `code`/`type`, never its message)."""
    if isinstance(error, openai.AuthenticationError):
        return AIErrorKind.INVALID_KEY
    if isinstance(error, (openai.PermissionDeniedError, openai.NotFoundError)):
        return AIErrorKind.NO_ACCESS
    if isinstance(error, openai.RateLimitError):
        if error.code in BILLING_CODES or error.type == "insufficient_quota":
            return AIErrorKind.BILLING
        return AIErrorKind.RATE_LIMITED
    if isinstance(error, openai.APIStatusError) and error.status_code == 402:
        return AIErrorKind.BILLING
    if isinstance(error, pydantic.ValidationError):
        return AIErrorKind.BAD_OUTPUT
    return AIErrorKind.UNAVAILABLE


def read_search_response(response) -> tuple[str, dict[str, str], bool]:
    """(notes text, url -> title, refused?) from a Responses API result with web search."""
    texts: list[str] = []
    sources: dict[str, str] = {}
    refused = False
    for item in getattr(response, "output", None) or []:
        item_type = getattr(item, "type", None)
        if item_type == "web_search_call":
            action = getattr(item, "action", None)
            action_type = getattr(action, "type", None)
            if action_type == "search":
                for source in getattr(action, "sources", None) or []:
                    if getattr(source, "url", None):
                        sources.setdefault(source.url, "")
            elif action_type == "open_page" and getattr(action, "url", None):
                sources.setdefault(action.url, "")
        elif item_type == "message":
            for part in getattr(item, "content", None) or []:
                part_type = getattr(part, "type", None)
                if part_type == "output_text":
                    if part.text:
                        texts.append(part.text)
                    for annotation in getattr(part, "annotations", None) or []:
                        if getattr(annotation, "type", None) == "url_citation" and annotation.url:
                            if not sources.get(annotation.url):
                                sources[annotation.url] = annotation.title or ""
                elif part_type == "refusal":
                    refused = True
    return "\n\n".join(texts).strip(), sources, refused


def read_chat_response(response) -> tuple[str, dict[str, str], dict[str, str]]:
    """(answer text, cited url -> title, searched url -> title) from a chat reply. Cited = url_citation annotations
    in the answer; searched = what the web search returned."""
    texts: list[str] = []
    cited: dict[str, str] = {}
    for item in getattr(response, "output", None) or []:
        if getattr(item, "type", None) != "message":
            continue
        for part in getattr(item, "content", None) or []:
            if getattr(part, "type", None) != "output_text":
                continue
            if part.text:
                texts.append(part.text)
            for annotation in getattr(part, "annotations", None) or []:
                if getattr(annotation, "type", None) == "url_citation" and annotation.url:
                    cited.setdefault(annotation.url, annotation.title or "")
    _, everything, _ = read_search_response(response)
    searched = {url: title for url, title in everything.items() if url not in cited}
    return "\n\n".join(texts).strip(), cited, searched


def _has_refusal(response) -> bool:
    return any(
        getattr(part, "type", None) == "refusal"
        for item in getattr(response, "output", None) or []
        if getattr(item, "type", None) == "message"
        for part in getattr(item, "content", None) or []
    )


class OpenAIProvider:
    name: ProviderName = "openai"

    def __init__(
        self, api_key: str, model: str, client: openai.AsyncOpenAI | None = None, research_model: str | None = None,
    ) -> None:
        self.model = model                                # chat and key check
        self.research_model = research_model or model     # course lookups (a cheaper model)
        self._client = client or openai.AsyncOpenAI(
            api_key=api_key,
            base_url=API_BASE_URL,
            max_retries=1,
            timeout=RESEARCH_TIMEOUT_SECONDS,
        )

    async def verify_key(self) -> None:
        """A one-word request with the smallest output limit: proves the key works and has access + credit."""
        try:
            await self._client.responses.create(
                model=self.model, input="ping", max_output_tokens=16, timeout=VERIFY_TIMEOUT_SECONDS,
            )
        except Exception as error:  # noqa: BLE001 - mapped to a fixed kind; the original is never surfaced
            raise self._fail("key check", error) from None

    async def research_course(self, code: str, title: str) -> ResearchOutcome:
        try:
            response = await self._client.responses.create(
                model=self.research_model,
                tools=[WEB_SEARCH_TOOL],
                include=["web_search_call.action.sources"],
                input=research_prompt(code, title),
                max_output_tokens=RESEARCH_MAX_OUTPUT_TOKENS,
            )
            notes, sources, refused = read_search_response(response)
            if refused:
                raise AIError(AIErrorKind.REFUSED)
            if not notes:
                raise AIError(AIErrorKind.BAD_OUTPUT)

            parsed = await self._client.responses.parse(
                model=self.research_model,
                input=extraction_prompt(code, title, notes, list(sources)),
                text_format=CourseResearch,
                max_output_tokens=EXTRACTION_MAX_OUTPUT_TOKENS,
            )
            if _has_refusal(parsed):
                raise AIError(AIErrorKind.REFUSED)
            if parsed.output_parsed is None:
                raise AIError(AIErrorKind.BAD_OUTPUT)
        except AIError:
            raise
        except Exception as error:  # noqa: BLE001
            raise self._fail("research", error) from None
        return ResearchOutcome(research=parsed.output_parsed, sources=sources)

    async def chat(self, system: str, turns: list[ChatTurn]) -> ChatReply:
        try:
            response = await self._client.responses.create(
                model=self.model,
                instructions=system,
                input=[{"role": turn.role, "content": turn.content} for turn in turns],
                tools=[CHAT_WEB_SEARCH_TOOL],
                include=["web_search_call.action.sources"],
                max_output_tokens=CHAT_MAX_OUTPUT_TOKENS,
            )
        except Exception as error:  # noqa: BLE001
            raise self._fail("chat", error) from None
        reply, cited, searched = read_chat_response(response)
        if _has_refusal(response):
            raise AIError(AIErrorKind.REFUSED)
        if not reply:
            raise AIError(AIErrorKind.BAD_OUTPUT)
        return ChatReply(reply=reply, sources=chat_sources(cited, searched))

    def _fail(self, what: str, error: Exception) -> AIError:
        kind = map_openai_error(error)
        logger.info("OpenAI %s failed: %s (%s)", what, kind.value, type(error).__name__)
        return AIError(kind)

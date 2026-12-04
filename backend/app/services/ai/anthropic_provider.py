"""Claude (Anthropic) with the student's own API key.

The client gets the key and the official API address explicitly: with an explicit `api_key` the SDK doesn't consult
credential environment variables, and config.py refuses to start with ANTHROPIC_BASE_URL / ANTHROPIC_CUSTOM_HEADERS
set, so a student's key can only go to api.anthropic.com.

Research is two calls (structured outputs can't be combined with web-search citations: the API returns 400):
  1. web search: free-text notes + every source URL the search returned
  2. extraction: the notes -> CourseResearch via structured output, with no tools
"""
from __future__ import annotations

import logging

import anthropic
import pydantic

from app.schemas.chat import ChatReply, ChatTurn
from app.schemas.research import CourseResearch
from app.services.ai.base import AIError, AIErrorKind, ProviderName, ResearchOutcome, chat_sources
from app.services.ai.prompts import extraction_prompt, research_prompt

logger = logging.getLogger(__name__)

API_BASE_URL = "https://api.anthropic.com"
VERIFY_TIMEOUT_SECONDS = 30.0
RESEARCH_TIMEOUT_SECONDS = 180.0
FALLBACK_BETA = "server-side-fallback-2026-07-01"
WEB_SEARCH_TOOL = {"type": "web_search_20260209", "name": "web_search", "max_uses": 5}
MAX_CONTINUATIONS = 3  # pause_turn: the server-side search loop paused; re-send to let it finish
RESEARCH_MAX_TOKENS = 4000
EXTRACTION_MAX_TOKENS = 4000
CHAT_MAX_TOKENS = 4000
CHAT_WEB_SEARCH_TOOL = {**WEB_SEARCH_TOOL, "max_uses": 3}  # fewer searches per chat answer: each one costs the student


def map_anthropic_error(error: Exception) -> AIErrorKind:
    """SDK exception -> AIErrorKind (most specific first; never looks at message text)."""
    if isinstance(error, anthropic.AuthenticationError):
        return AIErrorKind.INVALID_KEY
    if isinstance(error, (anthropic.PermissionDeniedError, anthropic.NotFoundError)):
        return AIErrorKind.NO_ACCESS
    if isinstance(error, anthropic.PaymentRequiredError):
        return AIErrorKind.BILLING
    if isinstance(error, anthropic.RateLimitError):
        return AIErrorKind.RATE_LIMITED
    if isinstance(error, anthropic.APIStatusError) and error.status_code == 402:
        return AIErrorKind.BILLING
    if isinstance(error, pydantic.ValidationError):
        return AIErrorKind.BAD_OUTPUT
    # Server errors (incl. overloaded), connection problems and timeouts, and anything unexpected (e.g. a 400 caused
    # by a request CertPath built) are not the student's fault: "try again".
    return AIErrorKind.UNAVAILABLE


def collect_search_output(content, texts: list[str], sources: dict[str, str]) -> None:
    """Adds the text blocks and every URL from web search results and citations in `content`."""
    for block in content or []:
        block_type = getattr(block, "type", None)
        if block_type == "text":
            if block.text:
                texts.append(block.text)
            for citation in getattr(block, "citations", None) or []:
                url = getattr(citation, "url", None)
                if url:
                    sources.setdefault(url, getattr(citation, "title", None) or "")
        elif block_type == "web_search_tool_result":
            results = getattr(block, "content", None)
            if isinstance(results, list):  # an error object instead of a list means the search failed
                for result in results:
                    url = getattr(result, "url", None)
                    if url:
                        sources.setdefault(url, getattr(result, "title", None) or "")


def read_chat_answer(content) -> tuple[str, dict[str, str], dict[str, str]]:
    """(answer text, cited url -> title, searched url -> title) from a chat reply's content blocks.

    With web search, Claude often writes a line before searching ("Let me look that up.") and the answer after the
    results, split into several text blocks around citations. The answer is the text after the last search; when there
    was no search (or nothing came after it) it's all of the text. Blocks are joined without separators because the
    citation splits fall mid-sentence."""
    blocks = list(content or [])
    last_search = max((index for index, block in enumerate(blocks)
                       if getattr(block, "type", None) in ("server_tool_use", "web_search_tool_result")), default=-1)
    after = [block for block in blocks[last_search + 1:] if getattr(block, "type", None) == "text"]
    answer_blocks = after if any(block.text and block.text.strip() for block in after) else \
        [block for block in blocks if getattr(block, "type", None) == "text"]

    cited: dict[str, str] = {}
    for block in answer_blocks:
        for citation in getattr(block, "citations", None) or []:
            url = getattr(citation, "url", None)
            if url:
                cited.setdefault(url, getattr(citation, "title", None) or "")
    searched: dict[str, str] = {}
    collect_search_output([block for block in blocks if getattr(block, "type", None) != "text"], [], searched)
    return "".join(block.text or "" for block in answer_blocks).strip(), cited, searched


class AnthropicProvider:
    name: ProviderName = "anthropic"

    def __init__(
        self, api_key: str, model: str, client: anthropic.AsyncAnthropic | None = None, research_model: str | None = None,
    ) -> None:
        self.model = model                                # chat and key check
        self.research_model = research_model or model     # course lookups (a cheaper model)
        self._fallbacks_unavailable: set[str] = set()     # models whose requests rejected server-side fallbacks
        self._client = client or anthropic.AsyncAnthropic(
            api_key=api_key,
            base_url=API_BASE_URL,
            max_retries=1,
            timeout=RESEARCH_TIMEOUT_SECONDS,
        )

    async def verify_key(self) -> None:
        """A one-word request at low effort: proves the key works and has access + credit for the model."""
        try:
            await self._client.messages.create(
                model=self.model,
                max_tokens=16,
                output_config={"effort": "low"},
                messages=[{"role": "user", "content": "ping"}],
                timeout=VERIFY_TIMEOUT_SECONDS,
            )
        except Exception as error:  # noqa: BLE001 - mapped to a fixed kind; the original is never surfaced
            raise self._fail("key check", error) from None

    async def research_course(self, code: str, title: str) -> ResearchOutcome:
        try:
            notes, sources = await self._search(code, title)
            research = await self._extract(code, title, notes, list(sources))
        except AIError:
            raise
        except Exception as error:  # noqa: BLE001
            raise self._fail("research", error) from None
        return ResearchOutcome(research=research, sources=sources)

    async def _search(self, code: str, title: str) -> tuple[str, dict[str, str]]:
        question = {"role": "user", "content": research_prompt(code, title)}
        messages = [question]
        texts: list[str] = []
        sources: dict[str, str] = {}
        for _ in range(MAX_CONTINUATIONS + 1):
            response = await self._search_call(messages)
            if response.stop_reason == "refusal":
                raise AIError(AIErrorKind.REFUSED)
            collect_search_output(response.content, texts, sources)
            if response.stop_reason != "pause_turn":
                break
            messages = [question, {"role": "assistant", "content": response.content}]
        notes = "\n\n".join(texts).strip()
        if not notes:
            raise AIError(AIErrorKind.BAD_OUTPUT)
        return notes, sources

    async def _search_call(self, messages):
        return await self._beta_create({
            "model": self.research_model,
            "max_tokens": RESEARCH_MAX_TOKENS,
            "output_config": {"effort": "medium"},
            "tools": [WEB_SEARCH_TOOL],
            "messages": messages,
        })

    async def chat(self, system: str, turns: list[ChatTurn]) -> ChatReply:
        history = [{"role": turn.role, "content": turn.content} for turn in turns]
        answer: list = []  # every content block so far, across pause_turn continuations
        try:
            for _ in range(MAX_CONTINUATIONS + 1):
                messages = [*history, {"role": "assistant", "content": answer}] if answer else history
                response = await self._beta_create({
                    "model": self.model,
                    "max_tokens": CHAT_MAX_TOKENS,
                    "output_config": {"effort": "low"},
                    "system": system,
                    "tools": [CHAT_WEB_SEARCH_TOOL],
                    "messages": messages,
                })
                if response.stop_reason == "refusal":
                    raise AIError(AIErrorKind.REFUSED)
                answer = [*answer, *(response.content or [])]
                if response.stop_reason != "pause_turn":
                    break
        except AIError:
            raise
        except Exception as error:  # noqa: BLE001
            raise self._fail("chat", error) from None
        reply, cited, searched = read_chat_answer(answer)
        if not reply:
            raise AIError(AIErrorKind.BAD_OUTPUT)
        return ChatReply(reply=reply, sources=chat_sources(cited, searched))

    async def _beta_create(self, params: dict):
        model = params["model"]
        if model not in self._fallbacks_unavailable:
            try:
                # Server-side fallbacks: if Claude declines for safety reasons, the API re-runs the request on a
                # fallback model in the same call (opt-in; recommended default for this model).
                return await self._client.beta.messages.create(**params, betas=[FALLBACK_BETA], fallbacks="default")
            except anthropic.BadRequestError:
                # Not available for this account or model: retry once without it rather than failing every call.
                self._fallbacks_unavailable.add(model)
        return await self._client.beta.messages.create(**params)

    async def _extract(self, code: str, title: str, notes: str, source_urls: list[str]) -> CourseResearch:
        response = await self._client.messages.parse(
            model=self.research_model,
            max_tokens=EXTRACTION_MAX_TOKENS,
            output_config={"effort": "low"},
            output_format=CourseResearch,
            messages=[{"role": "user", "content": extraction_prompt(code, title, notes, source_urls)}],
        )
        if response.stop_reason == "refusal":
            raise AIError(AIErrorKind.REFUSED)
        if response.stop_reason == "max_tokens" or response.parsed_output is None:
            raise AIError(AIErrorKind.BAD_OUTPUT)
        return response.parsed_output

    def _fail(self, what: str, error: Exception) -> AIError:
        kind = map_anthropic_error(error)
        logger.info("Anthropic %s failed: %s (%s)", what, kind.value, type(error).__name__)
        return AIError(kind)

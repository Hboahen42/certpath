"""The provider interface shared by Claude and ChatGPT, and the error kinds the API reports.

Provider error text never leaves the backend: every failure becomes an AIError with a fixed kind, which the
frontend turns into a friendly message (features/certifications/aiErrors.js).
"""
from __future__ import annotations

from dataclasses import dataclass, field
from enum import StrEnum
from typing import TYPE_CHECKING, Literal, Protocol

if TYPE_CHECKING:
    from app.schemas.chat import ChatReply, ChatTurn
    from app.schemas.research import CourseResearch

ProviderName = Literal["anthropic", "openai"]
PROVIDER_NAMES: tuple[ProviderName, ...] = ("anthropic", "openai")


class AIErrorKind(StrEnum):
    INVALID_KEY = "invalid_key"      # 401: wrong, revoked or incomplete key
    NO_ACCESS = "no_access"          # 403 / 404: key can't use the model (plan, region, workspace)
    BILLING = "billing"              # no credit / spend limit reached
    RATE_LIMITED = "rate_limited"    # 429 for other reasons
    UNAVAILABLE = "unavailable"      # 5xx, overloaded, connection or timeout problems
    REFUSED = "refused"              # the model declined the request
    BAD_OUTPUT = "bad_output"        # the answer couldn't be turned into valid research (cut off, unparseable)


# Kinds that mean the key itself can't be used right now (as opposed to a temporary problem).
KEY_PROBLEMS = frozenset({AIErrorKind.INVALID_KEY, AIErrorKind.NO_ACCESS, AIErrorKind.BILLING})


class AIError(Exception):
    """A provider call failed. Only the kind is kept, never the provider's message (it can echo request data)."""

    def __init__(self, kind: AIErrorKind) -> None:
        super().__init__(kind.value)
        self.kind = kind


@dataclass(frozen=True)
class ResearchOutcome:
    """What a provider found for one course: the extracted research plus every source the web search returned
    (url -> title, title may be empty). Only these URLs may be shown as sources (validation.clean_research)."""

    research: "CourseResearch"
    sources: dict[str, str] = field(default_factory=dict)


class AIProvider(Protocol):
    name: ProviderName
    model: str            # chat and the key check
    research_model: str   # course lookups (a cheaper model)

    async def verify_key(self) -> None:
        """Makes the smallest real request with the key. Raises AIError when the key can't be used."""
        ...

    async def research_course(self, code: str, title: str) -> ResearchOutcome:
        """Researches which certifications one course prepares for (web search, then structured extraction).
        Raises AIError."""
        ...

    async def chat(self, system: str, turns: list["ChatTurn"]) -> "ChatReply":
        """Answers the last user turn (web search allowed). Raises AIError."""
        ...


MAX_CHAT_SOURCES = 6


def chat_sources(cited: dict[str, str], searched: dict[str, str]) -> list[dict[str, str]]:
    """Sources to show under a chat answer: the pages the answer cites, or, when it cites none, the pages the search
    found. http(s) only, deduplicated, at most MAX_CHAT_SOURCES."""
    picked = cited or searched
    return [
        {"url": url, "title": title}
        for url, title in picked.items()
        if url.startswith(("https://", "http://"))
    ][:MAX_CHAT_SOURCES]

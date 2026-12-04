"""Request/response models for the certification chat (PRP ai-certs-5). Nothing here is stored."""
from __future__ import annotations

from typing import Literal

from pydantic import Field

from app.schemas.ai import CamelModel
from app.schemas.research import Source

MAX_TURN_CHARS = 4000
MAX_REQUEST_TURNS = 24


class ChatTurn(CamelModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=MAX_TURN_CHARS)


class ChatRequest(CamelModel):
    messages: list[ChatTurn] = Field(min_length=1, max_length=MAX_REQUEST_TURNS)
    # A saved recommendation the student asked about ("Ask about this"); only used to look up its name.
    focus_slug: str | None = Field(default=None, pattern=r"^[a-z0-9-]{1,80}$")


class ChatReply(CamelModel):
    reply: str
    sources: list[Source] = []

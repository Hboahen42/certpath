"""Saving course research that every student shares (public.shared_course_research).

Students can only read that table; this module writes it with the backend's secret key, and only for courses from the
official catalog researched under the catalog's own title (see research_service.run_research). Failures here never
affect the student's own results: sharing is a saving, not a requirement.
"""
from __future__ import annotations

import logging
from collections.abc import AsyncIterator, Callable
from contextlib import AbstractAsyncContextManager, asynccontextmanager
from datetime import datetime, timezone
from typing import Any, Protocol

import httpx
from postgrest import AsyncPostgrestClient
from postgrest.exceptions import APIError

from app.core.db import shared_db

logger = logging.getLogger(__name__)


class SharedResearchWriter(Protocol):
    async def save(self, code: str, title: str, results: list[dict[str, Any]], provider: str, model: str) -> None: ...


class PostgrestSharedResearchWriter:
    def __init__(self, db: AsyncPostgrestClient) -> None:
        self._db = db

    async def save(self, code: str, title: str, results: list[dict[str, Any]], provider: str, model: str) -> None:
        row = {"course_code": code, "course_title": title, "results": results, "provider": provider,
               "model": model, "researched_at": datetime.now(timezone.utc).isoformat()}
        try:
            await self._db.from_("shared_course_research").upsert(row, on_conflict="course_code").execute()
        except (APIError, httpx.HTTPError):
            logger.warning("Could not save shared course research")


SharedWriterOpener = Callable[[], AbstractAsyncContextManager[SharedResearchWriter | None]]


@asynccontextmanager
async def open_shared_writer() -> AsyncIterator[SharedResearchWriter | None]:
    """The writer, or None when SUPABASE_SECRET_KEY isn't set (results are then kept for the student only)."""
    client = shared_db()
    if client is None:
        yield None
        return
    try:
        yield PostgrestSharedResearchWriter(client)
    finally:
        await client.aclose()


def get_shared_writer_opener() -> SharedWriterOpener:
    """FastAPI dependency; tests override it."""
    return open_shared_writer

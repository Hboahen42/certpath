"""Reads and writes a student's courses and course research, always as that student (RLS).

Database error details can quote row values, so storage failures become a bare StoreError.
"""
from __future__ import annotations

import logging
from collections.abc import AsyncIterator, Callable
from contextlib import AbstractAsyncContextManager, asynccontextmanager
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Protocol

import httpx
from fastapi import Depends
from postgrest import AsyncPostgrestClient
from postgrest.exceptions import APIError

from app.core.db import get_user_db, user_db
from app.services.ai_key_store import StoreError

logger = logging.getLogger(__name__)

RESEARCH_COLUMNS = "course_code,course_title,status,error_kind,results,updated_at"
MAX_TITLE_LENGTH = 120


@dataclass(frozen=True)
class CourseInput:
    code: str   # 'CS480', no space
    title: str
    # In the official catalog: researched under the catalog title, and the result is shared with every student.
    shareable: bool = False


class ResearchStore(Protocol):
    async def course_inputs(self) -> list[CourseInput]: ...
    async def student_courses(self) -> tuple[list[CourseInput], list[CourseInput]]: ...
    async def rows(self) -> list[dict[str, Any]]: ...
    async def queue(self, user_id: str, courses: list[CourseInput], provider: str, model: str) -> None: ...
    async def save_done(self, user_id: str, code: str, results: list[dict[str, Any]]) -> None: ...
    async def save_failed(self, user_id: str, code: str, kind: str) -> None: ...
    async def delete_all(self, user_id: str) -> None: ...
    async def shares_research(self) -> bool: ...
    async def shared_results(self, codes: list[str]) -> dict[str, dict[str, Any]]: ...
    async def catalog_titles(self, codes: list[str]) -> dict[str, str]: ...
    async def save_copies(self, user_id: str, copies: list[tuple[CourseInput, dict[str, Any]]]) -> None: ...


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def merge_course_inputs(planned: list[dict], taken: list[dict]) -> list[CourseInput]:
    """Distinct courses from the calendar (all semesters) and "I've taken this", calendar first, in order."""
    courses: dict[str, CourseInput] = {}
    for row in [*planned, *taken]:
        code = str(row.get("course_code") or "").replace(" ", "").upper()
        title = " ".join(str(row.get("title") or "").split())[:MAX_TITLE_LENGTH]
        if code and title and code not in courses:
            courses[code] = CourseInput(code=code, title=title)
    return list(courses.values())


class PostgrestResearchStore:
    def __init__(self, db: AsyncPostgrestClient) -> None:
        self._db = db

    async def _run(self, request):
        try:
            return await request.execute()
        except (APIError, httpx.HTTPError):
            raise StoreError("Course research storage failed") from None

    async def course_inputs(self) -> list[CourseInput]:
        planned = await self._run(self._db.from_("planned_courses").select("course_code,title").order("created_at"))
        taken = await self._run(self._db.from_("taken_courses").select("course_code,title").order("created_at"))
        return merge_course_inputs(planned.data or [], taken.data or [])

    async def student_courses(self) -> tuple[list[CourseInput], list[CourseInput]]:
        """(courses on the calendar, courses marked "I've taken this"), each distinct, for the chat's context."""
        planned = await self._run(self._db.from_("planned_courses").select("course_code,title").order("created_at"))
        taken = await self._run(self._db.from_("taken_courses").select("course_code,title").order("created_at"))
        return merge_course_inputs(planned.data or [], []), merge_course_inputs([], taken.data or [])

    async def rows(self) -> list[dict[str, Any]]:
        response = await self._run(self._db.from_("course_research").select(RESEARCH_COLUMNS).order("created_at"))
        return response.data or []

    async def queue(self, user_id: str, courses: list[CourseInput], provider: str, model: str) -> None:
        now = _now()
        rows = [{
            "user_id": user_id, "course_code": course.code, "course_title": course.title, "provider": provider,
            "model": model, "status": "pending", "error_kind": None, "results": [], "updated_at": now,
        } for course in courses]
        if rows:
            await self._run(self._db.from_("course_research").upsert(rows, on_conflict="user_id,course_code"))

    async def save_done(self, user_id: str, code: str, results: list[dict[str, Any]]) -> None:
        await self._run(self._db.from_("course_research")
                        .update({"status": "done", "error_kind": None, "results": results, "updated_at": _now()})
                        .eq("user_id", user_id).eq("course_code", code))

    async def save_failed(self, user_id: str, code: str, kind: str) -> None:
        await self._run(self._db.from_("course_research")
                        .update({"status": "failed", "error_kind": kind, "updated_at": _now()})
                        .eq("user_id", user_id).eq("course_code", code))

    async def delete_all(self, user_id: str) -> None:
        await self._run(self._db.from_("course_research").delete().eq("user_id", user_id))

    async def shares_research(self) -> bool:
        """Whether the student opted in to shared research (profiles.share_course_research). Anything else, including
        not having chosen yet or the setting being unreadable, means private."""
        try:
            response = await self._run(self._db.from_("profiles").select("share_course_research").limit(1))
        except StoreError:
            logger.warning("Research sharing preference unreadable; treating it as off")
            return False
        rows = response.data or []
        return bool(rows) and rows[0].get("share_course_research") is True

    async def shared_results(self, codes: list[str]) -> dict[str, dict[str, Any]]:
        """Shared research for these courses (read as the student: students may read, not write, that table)."""
        if not codes:
            return {}
        try:
            response = await self._run(self._db.from_("shared_course_research")
                                       .select("course_code,course_title,results,provider,model,researched_at")
                                       .in_("course_code", codes))
        except StoreError:
            # Sharing only saves money: if the table is missing (migration not applied yet) or unreachable, the
            # student's courses are simply looked up with their key as before.
            logger.warning("Shared course research unavailable; looking courses up individually")
            return {}
        return {row["course_code"]: row for row in response.data or []}

    async def catalog_titles(self, codes: list[str]) -> dict[str, str]:
        """Official catalog title per code (the first listed when a code has several, e.g. special topics)."""
        if not codes:
            return {}
        response = await self._run(self._db.from_("courses").select("course_code,title")
                                   .in_("course_code", codes).order("id"))
        titles: dict[str, str] = {}
        for row in response.data or []:
            title = " ".join(str(row.get("title") or "").split())[:MAX_TITLE_LENGTH]
            if title:
                titles.setdefault(row["course_code"], title)
        return titles

    async def save_copies(self, user_id: str, copies: list[tuple[CourseInput, dict[str, Any]]]) -> None:
        """Copies shared research into the student's own rows (done right away, no AI call)."""
        now = _now()
        rows = [{
            "user_id": user_id, "course_code": course.code, "course_title": course.title,
            "provider": shared["provider"], "model": str(shared["model"])[:80], "status": "done", "error_kind": None,
            "results": shared.get("results") or [], "updated_at": now,
        } for course, shared in copies]
        if rows:
            await self._run(self._db.from_("course_research").upsert(rows, on_conflict="user_id,course_code"))


def get_research_store(db: AsyncPostgrestClient = Depends(get_user_db)) -> ResearchStore:
    """Request-scoped store (closed with the request). Tests override it."""
    return PostgrestResearchStore(db)


ResearchStoreOpener = Callable[[str], AbstractAsyncContextManager[ResearchStore]]


@asynccontextmanager
async def open_research_store(token: str) -> AsyncIterator[ResearchStore]:
    """A store for background work after the request has ended (the request's client is already closed)."""
    client = user_db(token)
    try:
        yield PostgrestResearchStore(client)
    finally:
        await client.aclose()


def get_research_store_opener() -> ResearchStoreOpener:
    return open_research_store

"""Which of a student's courses to research, running the research, and shaping results for the API.

Rules (PRP ai-certs-3): each course is researched once per student with that student's own key; at most
MAX_COURSES_PER_REFRESH per refresh, one after another; key problems (invalid, billing, no access) stop the batch;
pending rows older than STALE_AFTER were interrupted (e.g. a server restart) and are queued again.
"""
from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any

from pydantic import ValidationError

from app.schemas.research import RecommendationsResponse, ResearchRow, StoredMatch
from app.services.ai.base import KEY_PROBLEMS, AIError, AIErrorKind, AIProvider
from app.services.ai.validation import clean_research
from app.services.research_store import CourseInput, ResearchStoreOpener
from app.services.shared_research import SharedWriterOpener

logger = logging.getLogger(__name__)

MAX_COURSES_PER_REFRESH = 8
STALE_AFTER = timedelta(minutes=10)
# Up to this many courses are looked up without asking; more need the student's OK (they pay for each one).
ASK_ABOVE = 3
# Shared research older than this is looked up again (exam objectives and catalogs change).
SHARED_FRESH_FOR = timedelta(days=180)

# One refresh at a time per student (per process): two quick refreshes (e.g. React's double effect in development)
# would otherwise both queue the same courses and pay for the research twice.
_refresh_locks: dict[str, asyncio.Lock] = {}


def refresh_lock(user_id: str) -> asyncio.Lock:
    return _refresh_locks.setdefault(user_id, asyncio.Lock())


def _updated_at(row: dict[str, Any]) -> datetime:
    value = row.get("updated_at")
    if isinstance(value, datetime):
        return value if value.tzinfo else value.replace(tzinfo=timezone.utc)
    try:
        parsed = datetime.fromisoformat(str(value))
    except ValueError:
        return datetime.min.replace(tzinfo=timezone.utc)
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


def is_stale(row: dict[str, Any], now: datetime) -> bool:
    return row.get("status") == "pending" and now - _updated_at(row) > STALE_AFTER


def needs_research(
    courses: list[CourseInput], rows: list[dict[str, Any]], now: datetime, retry_failed: bool = False,
) -> list[CourseInput]:
    """Courses without usable research: never researched, interrupted (stale pending), or failed when retrying."""
    by_code = {row.get("course_code"): row for row in rows}
    todo = []
    for course in courses:
        row = by_code.get(course.code)
        if row is None or is_stale(row, now) or (retry_failed and row.get("status") == "failed"):
            todo.append(course)
    return todo


def plan_refresh(
    courses: list[CourseInput], rows: list[dict[str, Any]], now: datetime, retry_failed: bool = False,
) -> list[CourseInput]:
    """The courses to research now (at most MAX_COURSES_PER_REFRESH)."""
    return needs_research(courses, rows, now, retry_failed)[:MAX_COURSES_PER_REFRESH]


@dataclass(frozen=True)
class RefreshPlan:
    copies: list[tuple[CourseInput, dict[str, Any]]]   # served from shared research: free, done right away
    research: list[CourseInput]                         # looked up now with the student's key
    needs_confirmation: list[CourseInput]               # too many to start without asking (nothing queued)


def _fresh(shared: dict[str, Any], now: datetime) -> bool:
    return now - _updated_at({"updated_at": shared.get("researched_at")}) <= SHARED_FRESH_FOR


def plan_with_sharing(
    courses: list[CourseInput],
    rows: list[dict[str, Any]],
    now: datetime,
    shared: dict[str, dict[str, Any]],
    *,
    retry_failed: bool = False,
    use_shared: bool = True,
    confirmed: bool = False,
    approved: frozenset[str] = frozenset(),
) -> RefreshPlan:
    """Splits the courses that need research into free copies of shared research and paid lookups, and holds back the
    paid lookups for the student's OK when more than ASK_ABOVE of them aren't approved yet."""
    # Failed courses are always worth a free copy; paid retries need retry_failed.
    candidates = needs_research(courses, rows, now, retry_failed=True)
    copies, paid = [], []
    paid_codes = {course.code for course in needs_research(courses, rows, now, retry_failed)}
    for course in candidates:
        found = shared.get(course.code) if use_shared and course.shareable else None
        if found and _fresh(found, now):
            copies.append((course, found))
        elif course.code in paid_codes:
            paid.append(course)
    unapproved = [course for course in paid if course.code not in approved]
    if not confirmed and len(unapproved) > ASK_ABOVE:
        return RefreshPlan(copies=copies, research=[], needs_confirmation=paid)
    return RefreshPlan(copies=copies, research=paid[:MAX_COURSES_PER_REFRESH], needs_confirmation=[])


async def run_research(
    open_store: ResearchStoreOpener, token: str, user_id: str, provider: AIProvider, courses: list[CourseInput],
    open_shared: SharedWriterOpener | None = None,
) -> None:
    """Background task: research each queued course and save the result (or the failure kind) as the student.
    Results for catalog courses are also saved for every student to reuse (when the backend has its secret key)."""
    async with open_store(token) as store, _maybe(open_shared) as shared:
        for index, course in enumerate(courses):
            try:
                outcome = await provider.research_course(course.code, course.title)
                matches = clean_research(outcome.research, outcome.sources, course.code)
                results = [match.model_dump(by_alias=False) for match in matches]
                await store.save_done(user_id, course.code, results)
                if shared is not None and course.shareable:
                    await shared.save(course.code, course.title, results, provider.name, provider.research_model)
            except AIError as error:
                await store.save_failed(user_id, course.code, error.kind.value)
                if error.kind in KEY_PROBLEMS:
                    # Every remaining course would fail the same way (and the student has to fix the key first).
                    for remaining in courses[index + 1:]:
                        await store.save_failed(user_id, remaining.code, error.kind.value)
                    return
            except Exception as error:  # noqa: BLE001 - one course failing must not stop the others
                logger.warning("Course research failed unexpectedly (%s)", type(error).__name__)
                try:
                    await store.save_failed(user_id, course.code, AIErrorKind.UNAVAILABLE.value)
                except Exception:  # noqa: BLE001
                    logger.warning("Could not record a failed course research")


@asynccontextmanager
async def _maybe(open_shared: SharedWriterOpener | None):
    if open_shared is None:
        yield None
        return
    async with open_shared() as writer:  # yields None when the backend has no secret key
        yield writer


def _stored_matches(results: Any) -> list[StoredMatch]:
    matches = []
    for item in results if isinstance(results, list) else []:
        try:
            matches.append(StoredMatch.model_validate(item))
        except ValidationError:
            continue  # a row written by an older format: skip it rather than fail the page
    return matches


def build_response(rows: list[dict[str, Any]], now: datetime) -> RecommendationsResponse:
    shaped = []
    for row in rows:
        stale = is_stale(row, now)
        shaped.append(ResearchRow(
            course_code=row.get("course_code", ""),
            course_title=row.get("course_title", ""),
            status="failed" if stale else row.get("status", "failed"),
            error_kind=AIErrorKind.UNAVAILABLE.value if stale else row.get("error_kind"),
            results=_stored_matches(row.get("results")) if row.get("status") == "done" else [],
            updated_at=_updated_at(row),
        ))
    return RecommendationsResponse(rows=shaped, pending=sum(1 for row in shaped if row.status == "pending"))

import asyncio
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

from app.schemas.research import CertificationMatch, CourseResearch
from app.services.ai.base import AIError, AIErrorKind, ResearchOutcome
from app.services.research_service import (
    MAX_COURSES_PER_REFRESH,
    build_response,
    plan_refresh,
    run_research,
)
from app.services.research_store import CourseInput, merge_course_inputs

NOW = datetime(2026, 12, 3, 12, 0, tzinfo=timezone.utc)
CS480 = CourseInput("CS480", "Data Communications")
CY201 = CourseInput("CY201", "Intro to Cybersecurity")
MA223 = CourseInput("MA223", "Calculus")


def row(code, status, minutes_ago=1, **extra):
    return {"course_code": code, "course_title": "T", "status": status, "error_kind": None, "results": [],
            "updated_at": (NOW - timedelta(minutes=minutes_ago)).isoformat(), **extra}


class FakeStore:
    def __init__(self):
        self.saved = {}

    async def save_done(self, user_id, code, results):
        self.saved[code] = ("done", results)

    async def save_failed(self, user_id, code, kind):
        self.saved[code] = ("failed", kind)


def opener(store):
    @asynccontextmanager
    async def open_store(token):
        assert token == "student-token"
        yield store
    return open_store


class FakeProvider:
    name, model, research_model = "openai", "fake", "fake-cheap"

    def __init__(self, behaviour):
        self.behaviour = behaviour
        self.calls = []

    async def research_course(self, code, title):
        self.calls.append(code)
        result = self.behaviour.get(code)
        if isinstance(result, Exception):
            raise result
        return ResearchOutcome(research=CourseResearch(matches=[CertificationMatch(
            slug="comptia-network-plus", name="Network+", issuer="CompTIA", level="entry", field="networking",
            strength="core", reason="Covers networking.", other_related_courses=[],
            source_urls=["https://comptia.example/net"],
        )]), sources={"https://comptia.example/net": "Network+"})


# ---------- merge + plan ----------

def test_course_inputs_merge_calendar_and_taken_without_duplicates():
    courses = merge_course_inputs(
        [{"course_code": "CS480", "title": " Data  Communications "}, {"course_code": "CS480", "title": "dupe"}],
        [{"course_code": "CY201", "title": "Intro"}, {"course_code": "CS480", "title": "taken too"}, {"course_code": "", "title": "x"}],
    )
    assert courses == [CourseInput("CS480", "Data Communications"), CourseInput("CY201", "Intro")]


def test_plan_queues_only_courses_never_researched():
    rows = [row("CS480", "done"), row("CY201", "pending")]
    assert plan_refresh([CS480, CY201, MA223], rows, NOW) == [MA223]


def test_edge_case_stale_pending_requeued_and_failed_only_when_retrying():
    rows = [row("CS480", "pending", minutes_ago=30), row("CY201", "failed")]
    assert plan_refresh([CS480, CY201], rows, NOW) == [CS480]
    assert plan_refresh([CS480, CY201], rows, NOW, retry_failed=True) == [CS480, CY201]


def test_ac_7_2_edge_case_at_most_eight_per_refresh():
    courses = [CourseInput(f"CS{100 + i}", f"Course {i}") for i in range(12)]
    assert len(plan_refresh(courses, [], NOW)) == MAX_COURSES_PER_REFRESH


# ---------- run ----------

def test_run_saves_cleaned_results_per_course():
    store, provider = FakeStore(), FakeProvider({})
    asyncio.run(run_research(opener(store), "student-token", "u1", provider, [CS480]))
    status, results = store.saved["CS480"]
    assert status == "done" and results[0]["slug"] == "comptia-network-plus"
    assert results[0]["sources"] == [{"url": "https://comptia.example/net", "title": "Network+"}]


def test_ac_7_4_failure_a_key_problem_stops_the_batch():
    store = FakeStore()
    provider = FakeProvider({"CS480": AIError(AIErrorKind.BILLING)})
    asyncio.run(run_research(opener(store), "student-token", "u1", provider, [CS480, CY201, MA223]))
    assert provider.calls == ["CS480"]
    assert store.saved == {code: ("failed", "billing") for code in ("CS480", "CY201", "MA223")}


def test_failure_other_errors_fail_one_course_and_continue():
    store = FakeStore()
    provider = FakeProvider({"CS480": AIError(AIErrorKind.REFUSED), "CY201": RuntimeError("boom")})
    asyncio.run(run_research(opener(store), "student-token", "u1", provider, [CS480, CY201, MA223]))
    assert store.saved["CS480"] == ("failed", "refused")
    assert store.saved["CY201"] == ("failed", "unavailable")
    assert store.saved["MA223"][0] == "done"


# ---------- response ----------

def test_response_counts_pending_and_reports_stale_rows_as_failed():
    stored = {"slug": "x", "known": False, "name": "X", "issuer": "Y", "level": "entry", "field": "data",
              "strength": "helpful", "reason": "r", "related_courses": [], "sources": []}
    response = build_response([
        row("CS480", "done", results=[stored, {"broken": True}]),
        row("CY201", "pending"),
        row("MA223", "pending", minutes_ago=45),
    ], NOW)
    assert response.pending == 1
    by_code = {item.course_code: item for item in response.rows}
    assert len(by_code["CS480"].results) == 1
    assert by_code["MA223"].status == "failed" and by_code["MA223"].error_kind == "unavailable"
    dumped = response.model_dump(by_alias=True, mode="json")
    assert dumped["rows"][0]["courseCode"] == "CS480" and "relatedCourses" in dumped["rows"][0]["results"][0]

"""POST /api/recommendations/refresh and GET /api/recommendations with fakes (no database, no AI)."""
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app.core.auth import CurrentUser, get_current_user
from app.core.crypto import get_key_cipher
from app.core.rate_limit import RateLimiter, get_rate_limiter
from app.schemas.research import CertificationMatch, CourseResearch
from app.services.ai.base import ResearchOutcome
from app.services.ai.factory import get_provider_factory
from app.services.ai_key_store import StoredKey, get_ai_key_store
from app.services.research_store import CourseInput, get_research_store, get_research_store_opener
from app.services.shared_research import get_shared_writer_opener
from main import app

USER = CurrentUser(id="aaaaaaaa-0000-0000-0000-000000000001", token="student-token")
API_KEY = "sk-proj-REALLOOKINGkeyREALLOOKINGkey-abcd"


class KeyStore:
    def __init__(self, stored):
        self.stored = stored

    async def get(self, user_id):
        return self.stored


class Store:
    def __init__(self):
        self.courses = [CourseInput("CS480", "Data Communications"), CourseInput("CY201", "Intro to Cybersecurity")]
        self.table = {}
        self.catalog = {}   # code -> official title (public.courses)
        self.shared = {}    # code -> shared_course_research row
        self.sharing = True  # profiles.share_course_research (the sharing tests opt in)

    async def course_inputs(self):
        return self.courses

    async def rows(self):
        return list(self.table.values())

    async def queue(self, user_id, courses, provider, model):
        for course in courses:
            self.table[course.code] = {"course_code": course.code, "course_title": course.title, "status": "pending",
                                       "error_kind": None, "results": [], "updated_at": datetime.now(timezone.utc).isoformat()}

    async def save_done(self, user_id, code, results):
        self.table[code].update(status="done", results=results)

    async def save_failed(self, user_id, code, kind):
        self.table[code].update(status="failed", error_kind=kind)

    async def delete_all(self, user_id):
        self.table.clear()

    async def shares_research(self):
        return self.sharing

    async def catalog_titles(self, codes):
        return {code: self.catalog[code] for code in codes if code in self.catalog}

    async def shared_results(self, codes):
        return {code: self.shared[code] for code in codes if code in self.shared}

    async def save_copies(self, user_id, copies):
        for course, shared in copies:
            self.table[course.code] = {"course_code": course.code, "course_title": course.title, "status": "done",
                                       "error_kind": None, "results": shared["results"], "copied": True,
                                       "updated_at": datetime.now(timezone.utc).isoformat()}


class SharedWriter:
    def __init__(self):
        self.saved = {}

    async def save(self, code, title, results, provider, model):
        self.saved[code] = (title, provider, model)


class Provider:
    name, model, research_model = "openai", "fake-model", "fake-cheap-model"

    def __init__(self, api_key):
        self.api_key = api_key
        self.researched = []
        self.titles = []

    async def research_course(self, code, title):
        self.researched.append(code)
        self.titles.append(title)
        return ResearchOutcome(research=CourseResearch(matches=[CertificationMatch(
            slug="comptia-network-plus", name="Network+", issuer="CompTIA", level="entry", field="networking",
            strength="core", reason="Networking basics.", other_related_courses=[], source_urls=[],
        )]), sources={})


@pytest.fixture
def env():
    store = Store()
    providers = []
    stored_key = StoredKey("openai", get_key_cipher().encrypt(API_KEY), "abcd", datetime.now(timezone.utc))

    def factory(name, api_key):
        providers.append(Provider(api_key))
        return providers[-1]

    @asynccontextmanager
    async def open_store(token):
        yield store

    state = {"key": stored_key}
    app.dependency_overrides[get_current_user] = lambda: USER
    app.dependency_overrides[get_ai_key_store] = lambda: KeyStore(state["key"])
    app.dependency_overrides[get_research_store] = lambda: store
    app.dependency_overrides[get_research_store_opener] = lambda: open_store
    app.dependency_overrides[get_provider_factory] = lambda: factory
    limiter = RateLimiter()
    app.dependency_overrides[get_rate_limiter] = lambda: limiter
    writer = SharedWriter()
    state["shared_writer"] = writer

    @asynccontextmanager
    async def open_shared():
        yield writer

    app.dependency_overrides[get_shared_writer_opener] = lambda: open_shared
    yield TestClient(app), store, providers, state
    app.dependency_overrides.clear()


def test_ac_7_1_refresh_researches_unresearched_courses_with_the_students_key(env):
    client, store, providers, _ = env
    response = client.post("/api/recommendations/refresh")
    assert response.status_code == 200
    assert response.json() == {"queued": ["CS480", "CY201"], "copied": [], "needsConfirmation": []}
    assert providers[0].api_key == API_KEY            # decrypted from the student's own saved key
    assert providers[0].researched == ["CS480", "CY201"]  # TestClient runs the background task after the response
    listing = client.get("/api/recommendations").json()
    assert listing["pending"] == 0
    assert {row["courseCode"]: row["status"] for row in listing["rows"]} == {"CS480": "done", "CY201": "done"}
    assert listing["rows"][0]["results"][0]["slug"] == "comptia-network-plus"


def test_edge_case_a_second_refresh_queues_nothing_new(env):
    client, store, providers, _ = env
    client.post("/api/recommendations/refresh")
    second = client.post("/api/recommendations/refresh", json={"retryFailed": False})
    assert second.json()["queued"] == [] and len(providers) == 2 and providers[1].researched == []


def test_redo_all_looks_every_course_up_again(env):
    client, store, providers, _ = env
    client.post("/api/recommendations/refresh")
    assert client.post("/api/recommendations/refresh").json()["queued"] == []
    redo = client.post("/api/recommendations/refresh", json={"redoAll": True})
    assert redo.json()["queued"] == ["CS480", "CY201"]
    assert providers[-1].researched == ["CS480", "CY201"]
    assert all(row["status"] == "done" for row in store.table.values())


def test_failure_no_key_or_unreadable_key_is_409(env):
    client, _, _, state = env
    state["key"] = None
    assert client.post("/api/recommendations/refresh").json() == {"detail": {"kind": "no_key"}}
    assert client.get("/api/recommendations").status_code == 409
    state["key"] = StoredKey("openai", "gAAAAA-not-decryptable-ciphertext-000000", "abcd", datetime.now(timezone.utc))
    response = client.post("/api/recommendations/refresh")
    assert response.status_code == 409 and response.json() == {"detail": {"kind": "key_unreadable"}}


def test_failure_refresh_is_rate_limited(env):
    client, _, _, _ = env
    for _ in range(6):
        client.post("/api/recommendations/refresh")
    assert client.post("/api/recommendations/refresh").status_code == 429


# ---------- Shared research and asking before big batches ----------

SHARED_MATCH = {"slug": "comptia-security-plus", "known": True, "name": "Security+", "issuer": "CompTIA",
                "level": "entry", "field": "cybersecurity", "strength": "core", "reason": "Shared reason.",
                "related_courses": [], "sources": []}


def shared_row(code, days_old=1):
    when = datetime.now(timezone.utc) - timedelta(days=days_old)
    return {"course_code": code, "course_title": "Official", "results": [SHARED_MATCH], "provider": "anthropic",
            "model": "claude-sonnet-5-5", "researched_at": when.isoformat()}


def test_ac_7_10_shared_research_is_copied_for_free_and_new_catalog_results_are_shared(env):
    client, store, providers, state = env
    store.catalog = {"CY201": "Intro to Cybersecurity & AI", "CS480": "Data Communications (official)"}
    store.shared = {"CY201": shared_row("CY201")}
    response = client.post("/api/recommendations/refresh").json()
    assert response == {"queued": ["CS480"], "copied": ["CY201"], "needsConfirmation": []}
    assert providers[0].researched == ["CS480"]                        # CY201 cost nothing
    assert providers[0].titles == ["Data Communications (official)"]   # catalog title, not the student's
    assert store.table["CY201"]["results"][0]["reason"] == "Shared reason."
    # CS480 is in the catalog: its fresh result is saved for every student, with the cheaper lookup model.
    assert state["shared_writer"].saved == {"CS480": ("Data Communications (official)", "openai", "fake-cheap-model")}


def test_edge_case_non_catalog_or_stale_shared_research_is_looked_up_and_not_shared(env):
    client, store, providers, state = env
    store.catalog = {"CY201": "Intro to Cybersecurity & AI"}           # CS480 is a manual entry here
    store.shared = {"CY201": shared_row("CY201", days_old=400), "CS480": shared_row("CS480")}
    response = client.post("/api/recommendations/refresh").json()
    assert response["copied"] == [] and sorted(response["queued"]) == ["CS480", "CY201"]
    assert list(state["shared_writer"].saved) == ["CY201"]             # only the catalog course is shared


def test_redo_all_skips_shared_research(env):
    client, store, providers, state = env
    store.catalog = {"CY201": "Intro to Cybersecurity & AI"}
    store.shared = {"CY201": shared_row("CY201")}
    client.post("/api/recommendations/refresh")
    redo = client.post("/api/recommendations/refresh", json={"redoAll": True}).json()
    assert redo["copied"] == [] and redo["queued"] == ["CS480", "CY201"]


def test_ac_7_3_more_than_three_new_courses_wait_for_the_students_ok(env):
    client, store, providers, _ = env
    store.courses = [CourseInput(f"CS{100 + i}", f"Course {i}") for i in range(10)]
    asked = client.post("/api/recommendations/refresh").json()
    assert asked["queued"] == [] and len(asked["needsConfirmation"]) == 10 and providers[0].researched == []
    approved = client.post("/api/recommendations/refresh", json={"confirmed": True}).json()
    assert len(approved["queued"]) == 8                                 # still at most 8 at a time
    # The other 2 were approved earlier: the next visit looks them up without asking again.
    rest = client.post("/api/recommendations/refresh", json={"approvedCodes": asked["needsConfirmation"]}).json()
    assert rest["queued"] == ["CS108", "CS109"] and rest["needsConfirmation"] == []


def test_edge_case_up_to_three_new_courses_start_without_asking_and_free_copies_need_no_ok(env):
    client, store, providers, _ = env
    store.courses = [CourseInput(f"CS{100 + i}", f"Course {i}") for i in range(6)]
    store.catalog = {f"CS{100 + i}": f"Course {i}" for i in range(6)}
    store.shared = {f"CS{100 + i}": shared_row(f"CS{100 + i}") for i in range(3)}
    response = client.post("/api/recommendations/refresh").json()
    assert response["copied"] == ["CS100", "CS101", "CS102"]
    assert response["queued"] == ["CS103", "CS104", "CS105"] and response["needsConfirmation"] == []


def test_failure_a_failed_course_with_shared_research_is_filled_in_for_free(env):
    client, store, providers, _ = env
    store.catalog = {"CY201": "Intro to Cybersecurity & AI"}
    store.table["CY201"] = {"course_code": "CY201", "course_title": "x", "status": "failed", "error_kind": "billing",
                            "results": [], "updated_at": datetime.now(timezone.utc).isoformat()}
    store.shared = {"CY201": shared_row("CY201")}
    response = client.post("/api/recommendations/refresh").json()
    assert response["copied"] == ["CY201"] and store.table["CY201"]["status"] == "done"
    bad = client.post("/api/recommendations/refresh", json={"approvedCodes": ["not a code"]})
    assert bad.status_code == 422


def test_ac_7_9_failure_opted_out_students_neither_use_nor_add_to_the_shared_pool(env):
    client, store, providers, state = env
    store.sharing = False
    store.catalog = {"CY201": "Intro to Cybersecurity & AI", "CS480": "Data Communications"}
    store.shared = {"CY201": shared_row("CY201")}
    response = client.post("/api/recommendations/refresh").json()
    assert response["copied"] == [] and response["queued"] == ["CS480", "CY201"]   # both looked up with their key
    assert providers[0].researched == ["CS480", "CY201"]
    assert state["shared_writer"].saved == {}                                      # nothing added to the pool

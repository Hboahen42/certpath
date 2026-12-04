"""PostgrestResearchStore pieces that don't need a database: a missing shared table never breaks a refresh."""
import asyncio

import httpx
from postgrest.exceptions import APIError

from app.services.research_store import PostgrestResearchStore


class Query:
    def __init__(self, result=None, error=None):
        self.result, self.error = result, error

    def __getattr__(self, name):          # select / in_ / order ... return the same query
        return lambda *args, **kwargs: self

    async def execute(self):
        if self.error:
            raise self.error
        return self.result


class Db:
    def __init__(self, query):
        self.query = query
        self.tables = []

    def from_(self, table):
        self.tables.append(table)
        return self.query


class Result:
    def __init__(self, data):
        self.data = data


def test_shared_results_are_keyed_by_course_code():
    row = {"course_code": "CY201", "results": [], "provider": "anthropic", "model": "m", "researched_at": "x"}
    db = Db(Query(Result([row])))
    assert asyncio.run(PostgrestResearchStore(db).shared_results(["CY201"])) == {"CY201": row}
    assert db.tables == ["shared_course_research"]


def test_edge_case_no_codes_means_no_query():
    db = Db(Query(Result([])))
    assert asyncio.run(PostgrestResearchStore(db).shared_results([])) == {}
    assert db.tables == []


def test_failure_missing_or_unreachable_shared_table_means_nothing_shared():
    missing = APIError({"message": "relation does not exist", "code": "42P01"})
    for error in (missing, httpx.ConnectError("down")):
        store = PostgrestResearchStore(Db(Query(error=error)))
        assert asyncio.run(store.shared_results(["CY201"])) == {}


def test_sharing_preference_is_on_only_when_explicitly_chosen():
    for data, expected in (([{"share_course_research": True}], True), ([{"share_course_research": False}], False),
                           ([{"share_course_research": None}], False), ([], False)):
        assert asyncio.run(PostgrestResearchStore(Db(Query(Result(data)))).shares_research()) is expected


def test_failure_unreadable_sharing_preference_means_private():
    store = PostgrestResearchStore(Db(Query(error=APIError({"message": "column does not exist", "code": "42703"}))))
    assert asyncio.run(store.shares_research()) is False

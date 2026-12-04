"""Models for course research (PRP ai-certs-3).

Extraction models (CourseResearch and below) are the structured output both providers must return. They have no
length/number constraints on purpose: Claude strips them from schemas and OpenAI's strict mode rejects some, so limits
are enforced afterwards in app/services/ai/validation.py. Every field is required (nullable when optional), as
OpenAI's strict mode needs.
"""
from __future__ import annotations

from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.ai import CamelModel

Level = Literal["entry", "intermediate", "advanced"]
CertField = Literal["cybersecurity", "networking", "cloud", "it_support", "software", "data", "other_computing"]
Strength = Literal["core", "helpful"]
ResearchStatus = Literal["pending", "done", "failed"]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class RelatedCourse(StrictModel):
    code: str
    title: str


class CertificationMatch(StrictModel):
    slug: str | None
    name: str
    issuer: str
    level: Level
    field: CertField
    strength: Strength
    reason: str
    other_related_courses: list[RelatedCourse]
    source_urls: list[str]


class CourseResearch(StrictModel):
    matches: list[CertificationMatch]


# ----- What is stored (course_research.results) and returned to the browser (camelCase) -----

class Source(CamelModel):
    url: str
    title: str


class StoredCourse(CamelModel):
    code: str
    title: str


class StoredMatch(CamelModel):
    slug: str
    known: bool
    name: str
    issuer: str
    level: Level
    field: CertField
    strength: Strength
    reason: str
    related_courses: list[StoredCourse]
    sources: list[Source]


class ResearchRow(CamelModel):
    course_code: str
    course_title: str
    status: ResearchStatus
    error_kind: str | None = None
    results: list[StoredMatch] = []
    updated_at: datetime


class RecommendationsResponse(CamelModel):
    rows: list[ResearchRow]
    pending: int


class RefreshRequest(CamelModel):
    retry_failed: bool = False
    # Clear the student's saved research and look every course up again (e.g. to get newer explanations). Skips
    # shared research (the fresh results replace it).
    redo_all: bool = False
    # The student OK'd looking up however many courses need it (otherwise more than ASK_ABOVE are held back).
    confirmed: bool = False
    # Courses the student already OK'd earlier (e.g. the rest of an approved batch): they don't count toward asking.
    approved_codes: list[Annotated[str, Field(pattern=r"^[A-Z]{2,4}[0-9]{3}$")]] = Field(default=[], max_length=200)


class RefreshResponse(CamelModel):
    queued: list[str]                       # looked up now with the student's key (in the background)
    copied: list[str] = []                  # filled in from research shared by other students (free)
    needs_confirmation: list[str] = []      # need the student's OK first (nothing was queued)

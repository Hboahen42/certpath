"""Turns a provider's CourseResearch into what CertPath stores and shows (StoredMatch).

Model output is untrusted data. This keeps only what the app can stand behind: computer certifications, known slugs
where possible, tidy one-line reasons, real SEMO-style course codes, and source links that the web search actually
returned (never URLs the model wrote itself).
"""
from __future__ import annotations

import re
from urllib.parse import urlsplit, urlunsplit

from app.schemas.research import CourseResearch, Source, StoredCourse, StoredMatch
from app.services.ai.catalog import KNOWN_CERTIFICATIONS, slugify

MAX_MATCHES = 5
MAX_RELATED_COURSES = 6
MAX_SOURCES = 5
MAX_NAME_LENGTH = 80
MAX_REASON_LENGTH = 240
MAX_TITLE_LENGTH = 120

COURSE_CODE = re.compile(r"^\s*([A-Za-z]{2,4})\s*-?\s*(\d{3})\s*$")


def normalize_course_code(code: str) -> str | None:
    """'CY 410' / 'cy-410' / 'CY410' -> 'CY410'; None if it isn't a course code."""
    match = COURSE_CODE.match(code or "")
    return f"{match.group(1).upper()}{match.group(2)}" if match else None


def _one_line(text: str, limit: int) -> str:
    text = " ".join((text or "").split())
    if len(text) <= limit:
        return text
    cut = text[: limit - 1].rsplit(" ", 1)[0].rstrip(",;:")
    return f"{cut}…"


def normalize_url(url: str) -> str | None:
    """http(s) URLs only, without fragment or trailing slash, so equal links compare equal."""
    try:
        parts = urlsplit((url or "").strip())
    except ValueError:
        return None
    if parts.scheme not in ("http", "https") or not parts.netloc:
        return None
    return urlunsplit((parts.scheme, parts.netloc.lower(), parts.path.rstrip("/"), parts.query, ""))


def clean_research(research: CourseResearch, seen_sources: dict[str, str], course_code: str) -> list[StoredMatch]:
    seen = {}
    for url, title in seen_sources.items():
        key = normalize_url(url)
        if key and key not in seen:
            seen[key] = (url.strip(), _one_line(title, MAX_TITLE_LENGTH))

    own_code = normalize_course_code(course_code)
    cleaned: list[StoredMatch] = []
    used_slugs: set[str] = set()

    for match in research.matches:
        if len(cleaned) == MAX_MATCHES:
            break
        if match.slug in KNOWN_CERTIFICATIONS:
            slug, known = match.slug, True
            name, issuer = KNOWN_CERTIFICATIONS[slug]
        else:
            name = _one_line(match.name, MAX_NAME_LENGTH)
            issuer = _one_line(match.issuer, MAX_NAME_LENGTH)
            slug, known = slugify(f"{issuer} {name}" if issuer.lower() not in name.lower() else name), False
        reason = _one_line(match.reason, MAX_REASON_LENGTH)
        if not slug or not name or not reason or slug in used_slugs:
            continue

        related: list[StoredCourse] = []
        for course in match.other_related_courses:
            code = normalize_course_code(course.code)
            title = _one_line(course.title, MAX_TITLE_LENGTH)
            if code and title and code != own_code and all(code != existing.code for existing in related):
                related.append(StoredCourse(code=code, title=title))
            if len(related) == MAX_RELATED_COURSES:
                break

        sources: list[Source] = []
        for url in match.source_urls:
            key = normalize_url(url)
            if key in seen and all(normalize_url(existing.url) != key for existing in sources):
                original, title = seen[key]
                sources.append(Source(url=original, title=title or urlsplit(original).netloc))
            if len(sources) == MAX_SOURCES:
                break

        used_slugs.add(slug)
        cleaned.append(StoredMatch(
            slug=slug, known=known, name=name, issuer=issuer, level=match.level, field=match.field,
            strength=match.strength, reason=reason, related_courses=related, sources=sources,
        ))
    return cleaned

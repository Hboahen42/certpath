from app.schemas.research import CertificationMatch, CourseResearch, RelatedCourse
from app.services.ai.catalog import KNOWN_CERTIFICATIONS, slugify
from app.services.ai.prompts import display_code, extraction_prompt, research_prompt
from app.services.ai.validation import clean_research, normalize_course_code, normalize_url

SEEN = {
    "https://www.comptia.org/certifications/security": "CompTIA Security+",
    "https://semo.edu/catalog/cy-201/": "CY 201 course description",
}


def match(**overrides):
    fields = dict(
        slug="comptia-security-plus", name="Security+", issuer="CompTIA", level="entry", field="cybersecurity",
        strength="core", reason="Covers access control and threats.",
        other_related_courses=[RelatedCourse(code="CY 410", title="Web Application Security")],
        source_urls=["https://www.comptia.org/certifications/security"],
    )
    fields.update(overrides)
    return CertificationMatch(**fields)


def test_known_certification_uses_the_catalog_name_and_keeps_real_sources():
    [stored] = clean_research(CourseResearch(matches=[match()]), SEEN, "CY201")
    assert stored.slug == "comptia-security-plus" and stored.known
    assert stored.name == KNOWN_CERTIFICATIONS["comptia-security-plus"][0]
    assert [course.code for course in stored.related_courses] == ["CY410"]
    assert [source.url for source in stored.sources] == ["https://www.comptia.org/certifications/security"]
    assert stored.sources[0].title == "CompTIA Security+"


def test_ac_7_5_failure_urls_the_search_never_returned_are_dropped():
    research = CourseResearch(matches=[match(source_urls=[
        "https://made-up.example/security", "javascript:alert(1)", "https://semo.edu/catalog/cy-201#top",
    ])])
    [stored] = clean_research(research, SEEN, "CY201")
    # Only the SEMO page survives (same URL apart from the fragment and trailing slash).
    assert [source.url for source in stored.sources] == ["https://semo.edu/catalog/cy-201/"]


def test_edge_case_unknown_certification_gets_a_slug_from_issuer_and_name():
    research = CourseResearch(matches=[match(slug=None, name="PenTest+", issuer="CompTIA")])
    [stored] = clean_research(research, SEEN, "CY201")
    assert stored.slug == "comptia-pentest-plus" and not stored.known
    research = CourseResearch(matches=[match(slug="made-up-slug", name="CompTIA PenTest+", issuer="CompTIA")])
    assert clean_research(research, SEEN, "CY201")[0].slug == "comptia-pentest-plus"


def test_edge_case_related_courses_are_normalized_deduped_and_exclude_the_course_itself():
    research = CourseResearch(matches=[match(other_related_courses=[
        RelatedCourse(code="cy-410", title="Web App Security"),
        RelatedCourse(code="CY410", title="Duplicate"),
        RelatedCourse(code="CY 201", title="This course"),
        RelatedCourse(code="Senior seminar", title="Not a code"),
        *[RelatedCourse(code=f"CS{300 + i}", title=f"Course {i}") for i in range(10)],
    ])])
    [stored] = clean_research(research, SEEN, "CY201")
    codes = [course.code for course in stored.related_courses]
    assert codes[0] == "CY410" and "CY201" not in codes and len(codes) == 6 and len(set(codes)) == 6


def test_edge_case_limits_dedupes_and_trims_reasons():
    many = [match(slug=slug) for slug in list(KNOWN_CERTIFICATIONS)[:8]]
    many.insert(1, match())  # duplicate of the first
    stored = clean_research(CourseResearch(matches=many), SEEN, "CY201")
    assert len(stored) == 5 and len({item.slug for item in stored}) == 5
    long_reason = "word " * 100
    [trimmed] = clean_research(CourseResearch(matches=[match(reason=long_reason)]), SEEN, "CY201")
    assert len(trimmed.reason) <= 240 and trimmed.reason.endswith("…") and "\n" not in trimmed.reason


def test_failure_empty_reasons_or_names_are_dropped_and_no_matches_is_fine():
    research = CourseResearch(matches=[match(reason="   "), match(slug=None, name="", issuer="")])
    assert clean_research(research, SEEN, "CY201") == []
    assert clean_research(CourseResearch(matches=[]), {}, "CY201") == []


def test_helpers():
    assert normalize_course_code(" cy 410 ") == "CY410"
    assert normalize_course_code("CYBR-101") == "CYBR101"
    assert normalize_course_code("CY41") is None
    assert normalize_url("ftp://x.example/file") is None
    assert normalize_url("https://Example.com/a/#b") == "https://example.com/a"
    assert slugify("AWS Certified Cloud Practitioner") == "aws-certified-cloud-practitioner"
    assert slugify("!!!") == ""


def test_prompts_carry_only_course_data():
    assert display_code("CS480") == "CS 480" and display_code("CYBR101") == "CYBR 101"
    prompt = research_prompt("CY201", "Intro to Cybersecurity & AI")
    assert 'CY 201 "Intro to Cybersecurity & AI"' in prompt and "comptia-security-plus" in prompt
    extraction = extraction_prompt("CY201", "Intro", "notes " * 5000, ["https://a.example"])
    assert "https://a.example" in extraction and len(extraction) < 16000
    # The card's "Why" text must read like a friendly advisor, not exam-objective jargon.
    assert 'speaking to them as "you"' in extraction and "No jargon" in extraction

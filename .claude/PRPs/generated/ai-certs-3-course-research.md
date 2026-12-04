name: "AI Certifications 3/5: Course research (backend)"
description: |
  Third of five PRPs from `ai-certifications.md` (MASTER: read "All Needed Context" (Claude + OpenAI facts),
  "Known Gotchas", "Data model", "Pydantic schemas", "Provider interface", Task 3 + Task 4). Requires PRPs 1-2.
  The backend researches each of the student's courses with the student's own key and saves validated results
  for that student only. No card UI yet; the Certifications page only gets a status line.

## Goal
- Tables `public.course_research` and `public.taken_courses` (MASTER data model) with owner-only RLS + pgTAP.
- `app/services/ai/catalog.py` (KNOWN_CERTIFICATIONS + slugify), `prompts.py` (research + extraction; no personal
  data), `validation.py` (`clean_research`), providers gain `research_course` (TWO STEPS: web-search research,
  then structured extraction with no tools), `app/services/research_service.py`, `api/recommendations.py`:
  POST /api/recommendations/refresh {retryFailed?: bool} -> {queued: [codes]} (background) and
  GET /api/recommendations -> {rows: [...], pending: n}; both 409 {"kind":"no_key"} without a saved key.
- Frontend: `aiService.refreshRecommendations/listRecommendations`, `hooks/useRecommendations.js` (refresh on mount
  when a key exists; poll every 4 s while pending > 0), `services/takenCourseService.js` + `hooks/useTakenCourses.js`
  (Supabase, RLS), `components/certifications/ResearchStatusCard.jsx` ("Checking N new courses", failed rows with
  Try again). The page shows ResearchStatusCard above the (still sample) cards. PRP 4 builds the real cards.

## Out of scope
Card building/UI from results (PRP 4), chat (PRP 5).

## Critical rules (MASTER gotchas, repeated)
- Claude: web search tool `{"type":"web_search_20260209","name":"web_search","max_uses":5}` on
  `client.beta.messages.create(..., betas=["server-side-fallback-2026-07-01"], fallbacks="default",
  output_config={"effort":"medium"})`; handle `pause_turn` (max 3 continuations, re-send [user, assistant content]);
  `refusal` -> AIError(REFUSED); extraction with `client.messages.parse(..., output_format=CourseResearch)` and NO
  tools (structured outputs + citations = 400). web_search_tool_result `.content` is a list on success, an error
  object otherwise. Default model claude-opus-5-5 (env ANTHROPIC_MODEL). Read the claude-api skill first.
- OpenAI: `responses.create(tools=[{"type":"web_search"}], include=["web_search_call.action.sources"])` then
  `responses.parse(text_format=CourseResearch)`; strict schema = all fields required, nullable for optional; model
  env OPENAI_MODEL default gpt-6.2-astra.
- Source URLs kept only if seen in the search step; http(s) only; max 5. Course codes normalized
  `^([A-Z]{2,4})\s?(\d{3})$` -> 'CY410'. Max 5 matches, computer fields only.
- Every DB read/write as the student (`user_db(token)`); MAX 8 courses per refresh, sequential; key-level errors
  (invalid_key, billing, no_access) stop the batch and mark the rest failed with that kind; pending rows older than
  10 minutes count as failed.
- Courses researched = distinct planned_courses (all semesters) ∪ taken_courses, each once per student.
- Tests never call real providers: fakes via `get_provider` override; provider unit tests patch client methods
  and feed recorded-shape responses (build them from the SDK's types).

## Tasks
```yaml
Task 1: migration <timestamp>_course_research.sql (course_research + taken_courses) + pgTAP
  course_research_rls.test.sql (format/status checks, unique (user, code), B can't see/change A's rows, anon denied,
  cascade).
Task 2: schemas (CourseResearch, CertificationMatch, RelatedCourse, StoredMatch, ResearchRow; extra="forbid";
  camelCase aliases for API output) + catalog.py + validation.py + tests (expected; hallucinated URL dropped; bad
  codes dropped; unknown slug slugified; >5 trimmed; non-computer field dropped; self-reference removed).
Task 3: prompts.py + provider research_course (both) + tests (pause_turn continuation; refusal; error-object
  search result; URL collection from citations / annotations / sources; extraction failure -> BAD_OUTPUT).
Task 4: research_service.py + api/recommendations.py + tests (no key 409; queues only unresearched; stale pending
  re-queued; retryFailed; batch stops on invalid_key; results saved cleaned; rate limit 6/min on refresh).
Task 5: frontend services/hooks/ResearchStatusCard + page status; Jest tests for any new pure helpers (e.g.
  pendingCount, failedRows).
Task 6: docs (architecture.md tables + research flow; README note on cost: 2 calls per course billed to the
  student's key), TASK.md.
```

## Validation
```powershell
backend\.venv\Scripts\python.exe -m pytest backend\tests -v
cd frontend; npm run lint; npm test; npm run build; cd ..
npx supabase start; npx supabase migration up --local; npx supabase test db
# Manual research with a REAL key only with the user's explicit OK (it bills them): one refresh with 1-2 courses;
# check rows in course_research look sane (sources are real search URLs). Then: npx supabase stop
```

## Done when
All gates pass; one supervised real run (or skipped with the user's OK); docs updated; local stack stopped;
migration not pushed to the cloud without approval.

## Confidence: 7.5/10 (provider response shapes are the main risk; the two-step design and tests contain it)

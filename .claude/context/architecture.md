# CertPath Architecture

Last updated 2026-12-05 (catalog search ranking).

## Overview

```text
Browser (React + Vite)  --publishable key + user JWT-->  Supabase (PostgREST, Auth)  -->  Postgres + RLS
Browser  --Bearer user JWT-->  FastAPI backend (backend/main.py)  --checks the JWT: GET /auth/v1/user-->  Supabase Auth
backend/scripts (Python) --service-role key (trusted)-->  import_semo_catalog() RPC  -->  catalog tables
```

- The browser talks to Supabase directly. Every student table has Row Level Security, so the publishable
  key plus the student's session can only reach that student's rows. There is no FastAPI proxy for
  ordinary reads/writes.
- The FastAPI backend is for work that needs a server (AI recommendations, being built in five steps: see
  TASK.md Phase 4). Protected routes depend on `app.core.auth.get_current_user`, which verifies the caller's
  Supabase access token with the Auth server (works for HS256 locally and asymmetric keys in the cloud) and caches
  a valid result for 60 s by a hash of the token. The backend holds only the publishable key (`backend/.env`). CORS
  allows `ALLOWED_ORIGINS` only. The frontend calls it through `services/apiClient.js` (`VITE_API_URL`).
- Database work in the backend runs AS the student (`app/core/db.py`: PostgREST with the publishable key + the
  student's token), so RLS applies exactly as in the browser. No service-role key in the backend.
- AI keys (bring your own Claude/ChatGPT key): `POST/GET/DELETE /api/ai/key` (`app/api/ai_key.py`). POST tests the
  key with the provider (`app/services/ai/*_provider.py`, `verify_key`), encrypts it with Fernet/MultiFernet
  (`app/core/crypto.py`, `CERTPATH_KEY_ENCRYPTION_KEYS`) and upserts `public.ai_credentials` (ciphertext + 4-char
  hint). GET returns provider + hint only. Provider errors become fixed kinds (`AIErrorKind`: invalid_key, billing,
  no_access, rate_limited, unavailable); responses never carry provider text, keys or ciphertext; 422s never echo
  input (custom handler in `main.py`). Provider SDKs get the key and the official base URL explicitly, and config
  refuses to start with provider override variables set.
- Course research: `app/api/recommendations.py` -> `services/research_service.py` (`plan_refresh`: unresearched,
  interrupted (pending > 10 min) or, on retry, failed courses, max 8; per-user lock; FastAPI BackgroundTasks run
  `run_research` with a fresh as-the-student DB client). Each provider's `research_course` makes two calls: web search
  -> notes + every URL the search returned, then structured extraction (`CourseResearch`, no tools; Claude rejects
  structured outputs combined with citations). `services/ai/validation.py` keeps max 5 computer certifications,
  catalog slugs (`services/ai/catalog.py`), normalized course codes, and only sources the search returned. Key-level
  failures stop the batch. Background tasks are in-process: a server restart leaves rows pending, which are re-queued
  after 10 minutes.
- Research cost controls (2026-12-03): lookups use `*_RESEARCH_MODEL` (Sonnet 5.5 / gpt-5.4-mini), chat the main
  models. `api/recommendations.py` refresh: catalog courses (`public.courses`) get the official title and
  `shareable=True`; `research_service.plan_with_sharing` copies fresh (<= 180 days) `shared_course_research` rows into
  the student's `course_research` for free (failed rows too), and holds paid lookups for the student's OK when more
  than `ASK_ABOVE` (3) unapproved courses need them (`needsConfirmation`; `confirmed` / `approvedCodes` in the body).
  `run_research` saves catalog results to the shared table through `services/shared_research.py`, the only code that
  uses the secret key (`core/db.shared_db`, `SUPABASE_SECRET_KEY`): students can read that table but not write it
  (RLS + revoked grants), so results can't be planted. A missing/unreachable shared table degrades to "nothing shared".
  Opt-in per student (`profiles.share_course_research`: null = not chosen = off, true, false), read by
  `ResearchStore.shares_research()` (anything unreadable = off). Off: no pool reads, no pool writes. Frontend:
  `hooks/useResearchSharing.js`, `SharingChoiceCard` (asked once), `ResearchSharingSetting` (AI settings), wording in
  `features/certifications/researchSharing.js`.
- Certification chat: `app/api/chat.py` (`POST /api/ai/chat`, 20/min) -> `services/chat_service.py` (`trim_turns`:
  last 12 turns starting with the student's; `build_system_prompt`: course codes/titles + saved recommendations only,
  student/model text quoted and stripped of `"`/`<>` so it can't break out of the prompt) -> provider `chat()`
  (Claude: beta messages + server-side fallbacks, web search max 3, pause_turn continuations, answer = text after the
  last search; ChatGPT: Responses API + web search). Sources: cited URLs, or the search results when nothing is
  cited, http(s) only, max 6. Stateless: the browser sends the conversation each time (`hooks/useCertificationChat.js`),
  nothing is stored or logged. UI: `components/certifications/CertificationChat.jsx` (floating button; docked
  non-modal window on lg+, Sheet below) + `ChatPanel.jsx`; replies are plain text (`features/certifications/chat.js`
  `plainReply` strips leftover Markdown symbols).
  `app/api/common.py` holds the shared "saved key or 409" and decrypt helpers.
- Frontend recommendations: `components/certifications/RecommendationsProvider.jsx` (inside `AppLayout`, so it
  outlives page changes) owns the research state: `start()` (Certifications calls it each visit; refresh + list),
  polling every 4 s while anything is pending, and a toast via `components/ui/ToastProvider.jsx` when the last pending
  course finishes ("View" link when not on /certifications). Pages read it with `hooks/useRecommendations.js`. Cards
  are pure (`buildCertificationCards`, `rowsForStudentCourses`), from done rows of courses the student still has.
- The service-role key is used only by `backend/scripts/import_semo_courses.py` (catalog import).
- Frontend layers: `services/` (Supabase calls, return `{ data, error }`), `features/` (pure logic and
  mappers, unit-tested), `hooks/` (loading/error state), `components/` and `pages/` (UI).

## Data model

### Catalog (read-only for signed-in students; written only by the importer)

| Table | Key columns | Notes |
| --- | --- | --- |
| `courses` | `course_code` (AA999), `title`, `department` | unique (course_code, title) |
| `course_sections` | `course_id`, `term_code` (6 digits), `crn`, `section`, `credit_hours` | unique (term_code, crn) |
| `section_meetings` | `section_id`, `meeting_order`, text: `time_range`, `days`, `date_range`, `location`, `meeting_type`, `instructor`; structured: `start_time`, `end_time`, `day_numbers smallint[]` (Sunday = 0), `start_date`, `end_date` | text kept for traceability; CHECKs: times come in pairs and start < end, dates ordered, days 0-6 |

- Meeting times and days are parsed independently. If one is missing, the raw source text and whichever
  structured value exists are retained, but the frontend treats the meeting as unscheduled: it creates no
  calendar block or conflict. When the section has a scheduled meeting, the incomplete meeting is hidden from
  its displayed schedule; otherwise the course remains visible as TBA / no set time.
- RLS: `SELECT` for `authenticated` only (anon sees nothing).
- `search_catalog_course_ids(text, text, integer, integer)`: SECURITY INVOKER, EXECUTE for `authenticated` only.
  Filters to one term and ranks course-code matches ahead of title-only matches before applying pagination; the
  frontend fetches nested section details for those ranked course ids under the same RLS policies.
- `import_semo_catalog(jsonb)`: SECURITY DEFINER, empty search_path, EXECUTE granted to `service_role` only.
  Validates every record, upserts courses/sections, replaces a section's meetings.
- `catalog_terms()`: SECURITY INVOKER, EXECUTE for `authenticated`. Terms with `typical_start` (most common
  meeting start date); the app labels them "Spring 2027" etc. from that month.
- Data quirk: one SEMO online section lists "12:00 am - 11:59 pm" on every day ("any time"). It is stored as
  written; the app (`features/schedule/mappers.js`) treats it as no set time so it doesn't conflict.
- Flex sections (decision 2026-11-18): most SEMO sections are offered in person and online, listed as a
  classroom meeting plus a "TBA" / "WEB" meeting with no days (52 of 165 Spring 2027 sections). When a course
  has any scheduled meeting, the app hides its no-set-time meetings (`getDisplayMeetings` in
  `features/schedule/courseModel.js`): calendar, Course Details and catalog search show only the class time.
  Only courses with no scheduled meeting appear in the calendar's online row. The catalog and saved plans
  still store every meeting.

### Student data (owner-only via RLS)

| Table | Key columns | Notes |
| --- | --- | --- |
| `profiles` | `id` = auth user, `first_name`, `school`, `major`, `career_goal`, `onboarded_at` | created by the student during onboarding; no API delete |
| `semesters` | `user_id`, `name` (1-40 chars), `season` (Spring/Summer/Fall) + `year` (both or neither; null only for legacy custom-named rows), `term_code` (optional link to the catalog) | unique per student on lower(name) and on (season, year); `name` must equal "<season> <year>" when a season is set |
| `planned_courses` | `user_id`, `semester_id`, `section_id` (catalog sections), `course_code`, `title`, `credits`, `status` | unique (semester_id, course_code) |
| `planned_meetings` | `user_id`, `planned_course_id`, `day_numbers`, `start_time`, `end_time`, `location`, `start_date`, `end_date`, `meeting_type` | manual courses only |
| `ai_credentials` | `user_id` (PK), `provider` (anthropic/openai), `key_ciphertext` (Fernet, written by the backend), `key_hint` (last 4), `verified_at` | one key per student; owner-only RLS; the frontend never selects it |
| `course_research` | `user_id`, `course_code` (no space), `course_title`, `provider`, `model`, `status` (pending/done/failed), `error_kind`, `results` (jsonb array of validated matches) | unique (user_id, course_code); owner-only RLS; written by the backend as the student |
| `taken_courses` | `user_id`, `course_code`, `title` | PK (user_id, course_code); "I've taken this"; owner-only RLS; the browser reads/writes it directly |

- Every student table: `user_id uuid not null default auth.uid() references auth.users on delete cascade`.
- Policies (separate SELECT/INSERT/UPDATE/DELETE, `to authenticated`): `user_id = (select auth.uid())`.
  Inserts/updates of child rows also require the parent (semester / planned course) to belong to the
  same student, so nobody can attach rows to another student's ids. anon has no grants.
- Catalog vs planned data: a course added from the catalog stores only `section_id` (+ code/title/credits
  for display and the uniqueness rule); its meetings are always read from `section_meetings`. Manual courses
  store their meetings in `planned_meetings`. Nothing from the catalog is copied.
- Not enforced (open product decisions in TASK.md): a course limit per semester; conflicts blocking saves
  (the app warns instead).

## Tests

- `backend/tests/` (pytest): meeting parser, config, token verification (httpx MockTransport), rate limiter,
  API routes (FastAPI TestClient with dependency overrides). Tests set fake Supabase settings in `conftest.py`.
- `supabase/tests/database/` (pgTAP, `npx supabase test db`): RLS and constraints for profiles and plans,
  including cross-student access attempts and anon access.
- `frontend/tests/**/*.test.js` (Jest, mirrors the `src/` layout): pure logic, mappers, validation, error messages.
- Browser suites (Playwright, kept outside the repo during development) drive the app against the local stack.

## Migrations

Applied in order from `supabase/migrations/`. Never edit a migration that may be applied to the cloud
project; add a new one. Cloud pushes (`npx supabase db push`) only after the user reviews them.

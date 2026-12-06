# CertPath - Development Task Tracker

Last updated: December 5, 2026

## Status Legend

- [x] Completed or confirmed
- [ ] Pending, in progress, or not yet verified

Only mark implementation tasks complete after confirming the required functionality works.

## Current Focus

All planned features are built: auth + onboarding, the Schedule page (custom weekly calendar, catalog search,
manual classes, conflicts, structured semesters, SEMO credit-hour limits) and AI certification recommendations
(bring-your-own Claude/ChatGPT key, research, cards, chat). All 10 real migrations are pushed to the cloud project.

Next actions:

1. Commit the work: git has only the two setup commits; everything since is uncommitted. Add a GitHub remote.
2. Browser-check the changes marked "not checked in a browser" (Open Items, Medium).
3. Pick the next feature from the Backlog (deployment is the largest remaining phase).

## Open Items

- [x] Shared course research copy (2026-12-05, user clarification): explains reuse and contribution of recommendations
  for the same SEMO catalog course, reducing duplicate AI searches and API costs. Validated with 28 focused Jest tests,
  changed-file ESLint, and a production build. Related: Certifications / AI settings.

### High

- [ ] Commit the project (2026-12-04): only `446573c` and `099c6cb` exist; all application code, tests and the 10
  migrations since are uncommitted. Next action: a few logical commits; decide the branch name (`master` now,
  `main` in the docs) and add the GitHub remote.

### Medium

- [ ] Browser checks still pending for: delete semester (2026-12-02), course editing (2026-12-02), flex-section
  display (2026-11-18), credit-hour limits + credit ring (2026-12-04), retry failed research after a key change
  (2026-12-03), AI "Why" wording (needs a real research run).
- [ ] Real-key checks (cost a few requests on the user's key; need the user's OK): certification chat, and a real
  research run with the friendlier "Why" text.
- [ ] Back up `CERTPATH_KEY_ENCRYPTION_KEYS` from `backend/.env` (2026-12-03): without it, saved AI keys can't be
  decrypted. Confirm with the user that it is backed up.
- [ ] Discovered (2026-11-30): the user's cloud data may still have a Fall semester linked to term 202720 with Spring sections in it. The app now flags it (Unlink); those courses must be removed and re-added to Spring 2027.
- [ ] Discovered (2026-12-02): the user's own manual class dated Dec 1–11, 2026 was saved into Spring 2027. Next
  action: the user moves it (Edit class; dates now place it in Fall 2026 automatically).
- [ ] Discovered (2026-11-12): the dev servers on 5173/5174 use `frontend/.env.local`, which points at the CLOUD project. With Phase 8.5 the app now requires sign-in, so those servers would create cloud accounts, and onboarding fails there until the `profiles` migration is pushed. Next action: point `.env.local` at the local stack for development, or review + `db push` the migration and set the cloud URL configuration. Priority: High.
  Status (2026-12-04): `profiles` and every later migration are pushed, so onboarding works on the cloud; the
  remaining question is whether development should keep creating accounts in the cloud project. Priority: Medium.
- [ ] `.claude/context/requirements.md` is missing, though CLAUDE.md says to read it. Next action: write it (REQ-1..
  REQ-n and TC-xx from the professor's list, including the new REQ-4 credit-hour rule).
- [ ] Docs vs. code (2026-12-04): CLAUDE.md lists FullCalendar React and Playwright, but the calendar is custom
  (`CalendarGrid`) and browser checks were ad-hoc Playwright scripts (no config or suite in the repo). React Testing
  Library is now set up. Next action: update CLAUDE.md/PLANNING.md, or add a Playwright suite.
- [ ] Tell the professor that REQ-4 / TC-07 changed from the 7-course limit to SEMO credit-hour limits (2026-12-04).

### Low

- [ ] Discovered (2026-12-04): catalog search uses `ilike '%text%'` on course code and title, which can't use the
  existing btree indexes. Fine for SEMO's 98 courses; once every SEMO class is imported, consider a `pg_trgm` GIN
  index (needs a reviewed migration) if search gets slow. Priority: Low. Related: catalog search.
- [ ] Discovered (2026-12-04): the credit-hour limit is enforced in the frontend only, like the old course cap; a
  direct API/database write can still exceed it. Next action, if wanted: a database trigger on `planned_courses`.
  Priority: Low. Related: REQ-4.
- [ ] Discovered (2026-12-02): catalog term labels come from the most common start date and May counts as Spring
  (`termLabel` in mappers.js), so a summer term starting May 31 would be labelled "Spring" and two terms could share
  a label. `findCatalogTerm` picks the one with more sections, which hides the problem. Next action: label terms
  from SEMO's own "Associated Term" text in the scraper. Priority: Low until a summer term is imported.
- [ ] Discovered (2026-12-01): at 320px wide the calendar toolbar's date range was squeezed to ~15px when the conflict chip and Today button were both showing (pre-existing). Moving Today out of the toolbar (below) widened it to ~55px, which still cuts longer ranges short. Next action, if wanted: a shorter view switcher ("3D/5D/W") on the smallest phones.
- [ ] Discovered (2026-11-12): the production bundle is now ~595 kB minified (173 kB gzipped) (Vite warns above 500 kB) because the Supabase client is loaded for the first time. Next action: consider lazy-loading the auth pages or splitting vendor chunks. Priority: Low.
- [ ] Repository leftovers: unfilled `.claude/features/INITIAL.md` template; committed `.claude/settings.local.json`
  (review permissions, consider untracking). The empty `initial_schema` migration stays (recorded in the cloud history).
- Discovered (2026-12-02): local `supabase/config.toml` has `enable_confirmations = true`, so local sign-ups
  need the email confirmed (Inbucket at http://127.0.0.1:54324) before they get a session.
- Discovered (2026-11-12): a long-running Vite dev server (port 5173) served index.css without running Tailwind, so the app looked unstyled there. Restarting `npm run dev` fixes it; servers started fresh compile correctly.

## Backlog

- [ ] Next version (user decision, 2026-12-05): in-app feedback form. Plan: "Send feedback" in the avatar menu and a
  Settings card; Bug / Idea / Something's confusing / Other + message + optional contact checkbox; page, screen size,
  theme attached; `feedback` table students can insert into but never read (RLS + pgTAP), ~5 per hour; read in the
  Supabase dashboard, optional webhook to email/Discord later. Then 👍 / 👎 on certification cards. See SPEC.md
  "Next version". Priority: next version.
- [ ] Future setting (user request, 2026-11-12): "Show full day" toggle in Settings -> passes `showFullDay` to `CalendarGrid` (midnight–midnight grid; the first scroll position also keeps the current time visible). Store the preference per student (localStorage first; a profile/settings row once Supabase Auth exists). Note: on the default grid, classes starting before 6 AM or ending after 11 PM are clipped. Priority: Low. Related: Settings page (ProfileMenu "Settings" item, PRP Task 6.5).
- [ ] Follow-up: mobile Agenda/"Today" list view; seasonal greetings (finals, registration).
- [ ] Deployment (Phase 5): production environment configuration, deploy frontend and backend, verify.
- [ ] More React Testing Library component tests. Done (2026-12-04): Add class form, catalog search, semester
  menu, ConfirmSheet/Sheet, AI settings, sign-in + forgot password. Not yet: Get started / sign-up (AccountStep),
  onboarding, update password, Course Details, certification cards and chat, the calendar (layout needs a browser).
- [ ] Decide whether scheduling conflicts block saving (Open Decisions).
- [ ] Out of scope for the UI polish PRP (2026-11-12), recorded for later (certification recommendations were built since, by the AI certifications feature): seat counts, waitlists, prerequisites or any claim that a section is open for registration. Onboarding, the mobile Agenda view, seasonal greetings and the "Show full day" setting are tracked in their own entries. Priority: Low.

## Phase 0: Planning and Project Setup

### Planning

- [x] Define CertPath's main purpose.
- [x] Select React with JavaScript and JSX.
- [x] Select FastAPI for backend services.
- [x] Select Supabase Cloud for database and authentication.
- [x] Select Tailwind CSS for styling.
- [x] Select FullCalendar React for the weekly schedule. (Later replaced by a custom calendar, see Phase 1.)
- [x] Choose the Coursicle-inspired dashboard direction.
- [x] Decide to support manual entry and catalog search.
- [x] Choose SEMO as the initial university.
- [x] Put Agent Teams implementation on hold.
- [x] Save and review `.claude/context/PLANNING.md`.
- [x] Save and review `.claude/context/TASK.md`. (Cleaned up 2026-12-04.)
- [x] Update `CLAUDE.md` with the finalized project paths.
- [x] Update the PRP commands to use the new paths.
- [ ] Create or update `requirements.md`. (Missing; see Open Items.)
- [x] Create or update `architecture.md`. (2026-11-13)

### Repository Setup

- [x] Verify the CertPath Git repository is initialized.
- [ ] Verify the `.claude/` folder structure. (Missing: `requirements.md`, `examples/`.)
- [x] Verify the React frontend starts successfully.
- [x] Verify the FastAPI backend starts successfully. (uvicorn, smoke-tested against the cloud 2026-12-03)
- [x] Verify the `.gitignore` excludes credentials and generated files. (Except `frontend/coverage/`; see Open Items.)
- [ ] Commit the project foundation. (See Open Items, High.)

### Supabase Cloud

- [x] Verify the Supabase Cloud project exists.
- [x] Verify the frontend environment configuration.
- [x] Verify Supabase CLI authentication.
- [x] Verify the Supabase CLI is linked to the correct project. (`db push` used since 2026-11-13)
- [x] Verify the `initial_schema` migration file exists. (Still an empty placeholder; the schema is in later migrations.)
- [x] Review the initial database schema.
- [x] Implement database migrations. (catalog, profiles, student plans, semester terms, AI credentials, research)
- [x] Implement RLS policies. (pgTAP: 7 files / 111 tests, 2026-12-03)
- [x] Apply migrations to the cloud project. (All pushed with the user's approval; last 2026-12-03)
- [x] Verify database access and authorization. (pgTAP locally; anonymous reads refused on the cloud)

### Authentication

- [x] Configure Supabase Auth. (Local `supabase/config.toml` and the cloud dashboard; Google verified on the cloud 2026-11-13.)
- [x] Implement sign-up. (Email + password with confirmation, and Google. Microsoft removed for now.)
- [x] Implement sign-in.
- [x] Implement sign-out.
- [x] Implement session handling.
- [x] Protect authenticated routes.
- [x] Test authentication failures. (Verified against the local stack, PRP Phase 8.5.)

## Phase 1: Dashboard and Calendar

- [x] Create the main dashboard layout.
- [x] Create the sidebar navigation. (Replaced by a top bar + phone tab bar, UI polish Phase 6.)
- [x] Create the semester selector.
- [x] Install and configure FullCalendar React. (Not used: a custom `CalendarGrid` was built instead.)
- [x] Display sample courses on the weekly calendar. (Now saved courses from Supabase.)
- [x] Assign distinct colors to course blocks.
- [x] Display course details when selected.
- [x] Support desktop and mobile layouts.
- [x] Add loading and empty states.
- [x] Add frontend component tests. (React Testing Library, 2026-12-04: Add class form first; more in the Backlog.)

## Phase 2: Semester and Course Management

### Semester Management

- [x] Implement student semester creation. (Phase 9, 2026-11-13)
- [x] Implement semester selection.
- [x] Retrieve saved semester plans.
- [x] Associate planned courses with semesters.
- [x] Test semester data isolation between users. (pgTAP + browser)
- [x] Delete a semester (2026-12-02): "Delete <semester>" item in the semester menu, confirmation sheet that
  states how many planned classes go with it (DB cascade), page falls back to the default semester.
  Jest + pgTAP ("B cannot delete A's semesters") pass. Not clicked through in a browser yet.
- [x] Structured semesters (2026-12-02, PRP `semester-terms`): season + year picker instead of free-text names,
  automatic SEMO term link, real term dates, date-ordered menu and default selection (covering today, else
  next), one semester per term (DB), legacy "Set term", out-of-range warning for manual class dates.
  Migration `20261202120000_semester_terms.sql` applied LOCALLY only; Jest 306/306, pgTAP 3/3 files, backfill
  checked on sample rows, API checked with a temporary local user. Not clicked through in a browser yet.
- [x] Pushed `20261202120000_semester_terms.sql` to the cloud project (2026-12-02, approved by the user) after the
  app hit `400` on `semesters?select=...season,year` against the cloud database. Cloud and local migrations match.

### Manual Course Management

- [x] Create the manual course entry form.
- [x] Validate required fields.
- [x] Validate course codes. (form + DB CHECK)
- [x] Detect duplicate courses within a semester. (form + DB unique)
- [x] Implement course creation.
- [x] Fixed (2026-12-02, user report: "semesters won't switch"): a manual class dated Dec 1–11, 2026 had been saved
  into Spring 2027 (Add class saves into the selected semester). Picking Spring jumped the calendar to that December
  class, which was outside Spring's dates, so the scroll-based switch flipped the selector to Fall and the class
  vanished. Fixes in `semesterManager.js`: a semester's calendar range is now the union of its season, its matching
  catalog term and its own classes (the jump target is always inside it, so no bounce); term dates only apply when
  the term matches the semester (a wrongly linked Fall no longer takes Spring's Jan–May dates); seasons leave no gap
  (Spring starts Jan 1 again on the calendar; the date warning still quotes SEMO's exact Jan 19 – May 14). New: when a
  class's dates fall in another semester, Add class offers "Add to Fall 2026 instead" and Edit class has a Semester
  picker + "Move to Fall 2026" (`findSemesterForDates`; `updateManualCourse` takes `semesterId`). Also fixed duplicate
  React keys on the two sheets in SchedulePage. Jest 319 pass; integration 5/5 (local). Playwright in Chrome against
  the local stack: menu + arrow switching 45/45 (3 data shapes) BEFORE the final range fix (the full rerun after it
  was stopped by the user); after the fix: the user's case (Spring stays selected, December class visible while
  scrolling) and the move/add flow 11/11. The user's own misplaced class still needs moving (Edit class -> Move to
  Fall 2026).
- [x] Changed (2026-12-02, user request): manual classes with dates now go into the semester their dates fall in
  automatically (`semesterForClass` in semesterManager.js), for both Add class and Edit class. The save button
  names the destination ("Add to Fall 2026" / "Save to Fall 2026") with a one-line note, and the page switches to
  that semester afterwards. Removed: the out-of-semester warning, "Add to … instead", and Edit class's Semester
  picker (plus the now-unused `semesterReferenceRange`, `classDatesOutsideRange`, `datesOutsideMessage`). Dates in
  no semester (e.g. Summer with no Summer semester) keep the class in the selected one, with a note. Jest 319 pass;
  Playwright move/add flow 11/11 against the local stack.
- [x] Implement course editing. (2026-12-02, PRP Phase 10A) "Edit class" in Course Details for manually added
  classes opens the Add class form filled in (`formFromCourse`); `updateManualCourse` updates the row, inserts the
  new meetings, then deletes the old ones, undoing earlier steps if a later one fails. Catalog sections can't be
  edited (times come from SEMO): remove and add another section. Jest 310 pass; integration test
  `frontend/tests/integration/plannedCourseService.test.js` (local stack only, opt-in) 4/4; pgTAP adds "B cannot
  edit A's courses/meetings". No migration. Not clicked through in a browser yet.
- [x] Implement course deletion.
- [x] Save course information to Supabase.
- [x] Display saved courses on the calendar.
- [x] Add course management tests. (Jest + opt-in integration test against the local stack)
- [x] Semester credit-hour limits (REQ-4, 2026-12-04; replaced the 7-course limit). Details in Discovered During Work.

### Scheduling

- [x] Support multiple meeting days.
- [x] Support multiple meetings per course section.
- [x] Support asynchronous courses.
- [x] Detect overlapping meeting times.
- [x] Consider meeting date ranges.
- [x] Display schedule conflict warnings.
- [x] Test scheduling edge cases.

## Phase 3: University Course Catalog

- [ ] Define the catalog provider interface. (Not needed so far: the catalog is imported into Supabase.)
- [x] Create mock SEMO catalog data. (Replaced by SEMO's published Spring 2027 schedule for BA, CH, CS and CY,
  scraped with `scraper/` into `data/` and imported locally and to the cloud.)
- [x] Implement catalog course search. (SEMO term 202720)
- [x] Implement section selection.
- [x] Display meeting times.
- [x] Add selected sections to semester plans.
- [ ] Investigate an authorized SEMO data source.
- [ ] Add catalog integration tests.

## Phase 4: Certification Recommendations

- [x] Define the initial certification data model. (`course_research`, `shared_course_research`, `taken_courses`)
- [x] Create course-to-certification mappings. (Replaced by AI research per course; the user decided against a
  hand-written mapping.)
- [x] Implement recommendation logic.
- [x] Build the recommendations page.
- [x] Explain why certifications are recommended.
- [x] Add recommendation tests.

Plan (2026-12-02, decided with the user): AI-researched recommendations with each student's own Claude or ChatGPT
key (required; no sharing between students; keys encrypted server-side). Master PRP:
`.claude/PRPs/generated/ai-certifications.md`; mockup https://claude.ai/artifact/Q62gD6N9KCSVpmaawnfjfq. Built in
five steps, one at a time:
- [x] 1/5 Backend foundation (venv rebuild, token auth, CORS, apiClient) - `ai-certs-1-backend-foundation.md`
  Done 2026-12-02: backend/.venv rebuilt on Python 3.14.7 (the old one pointed at a removed Python 3.13);
  `app/core/config.py` (env + backend/.env, fails naming the missing variable), `app/core/auth.py` (token checked with
  GET /auth/v1/user, 60 s cache keyed by sha256(token), 401/503 kinds, token never logged), `app/core/rate_limit.py`
  (per-process sliding window), `GET /api/me`, CORS from ALLOWED_ORIGINS; frontend `lib/apiConfig.js` +
  `lib/apiBaseUrl.js` (VITE_API_URL, default localhost:8000) and `services/apiClient.js` ({ data, error }, never
  throws). pytest 79 pass (19 new), Jest 327 pass (9 new), lint 0 errors, build ok. Manual against the local stack
  with a real local login: 6/6 (401 without/with a bad token, 200 + the right user, cache, CORS) and the token never
  appears in the backend console. Note: Starlette warns that its TestClient prefers httpx2; harmless, and httpx2
  arrives with the anthropic SDK in step 2.
- [x] 2/5 AI key settings (encrypted key, Claude/ChatGPT, key-required screen) - `ai-certs-2-ai-key-settings.md`
  Done 2026-12-02: migration `20261203090000_ai_credentials.sql` (LOCAL only) + pgTAP (13); `app/core/crypto.py`
  (MultiFernet, CERTPATH_KEY_ENCRYPTION_KEYS required at startup), `app/core/db.py` (PostgREST as the student),
  `app/services/ai_key_store.py`, `app/services/ai/{base,anthropic_provider,openai_provider,factory}.py`
  (verify_key + error kinds), `app/api/ai_key.py` (POST/GET/DELETE /api/ai/key), 422 handler that never echoes input,
  config refuses provider override env vars. anthropic 2.16.0 + openai 3.62.2 pinned (requirements fully pinned).
  Frontend: aiService, useAiKey, aiProviders/aiErrors (tested), KeyRequired, AiSettingsSheet, CertificationsPage
  (key-required / chip / sample cards only with a key). pytest 127 pass (+1 opt-in local DB test, passes), Jest 334,
  lint 0 errors, build ok, pgTAP 4 files pass. Playwright vs local stack 18/18: fake Claude + ChatGPT keys rejected by
  the real providers -> friendly message, nothing saved; saved-key view shows only the hint; Remove works; no key or
  ciphertext in any response or the backend console; phone layout. NOT done: saving a REAL key (bills its owner):
  the user should try it once. Cloud (2026-12-03, user approved): `20261203090000_ai_credentials.sql` pushed after a
  dry run (first attempt hit a transient Supabase API 502, nothing applied; retry succeeded); anonymous read of
  ai_credentials on the cloud -> 401/42501. `backend/.env` created from frontend/.env.local (cloud URL + publishable
  key) with a freshly generated CERTPATH_KEY_ENCRYPTION_KEYS; the user must back that key up. Backend smoke test
  against the cloud: /health ok, /api/me 401 without login, fake token rejected by cloud Auth.
  Verified by the user (2026-12-03): a real OpenAI (ChatGPT) key saved through AI settings against the cloud project,
  passed the live key check and shows the sample recommendations (to be replaced in steps 3-4).
- [x] 3/5 Course research (two-step web research + validation, per student) - `ai-certs-3-course-research.md`
  Done 2026-12-03: migration `20261203120000_course_research.sql` (LOCAL only until the user approves a push) + pgTAP
  (18; 5 files pass); `schemas/research.py`, `services/ai/{catalog,validation,prompts}.py`, `research_course` in both
  providers (web search -> structured extraction; Claude server-side fallbacks with a retry without them if the
  account rejects the beta; pause_turn continued up to 3x; research timeout 180 s), `services/research_store.py`,
  `services/research_service.py`, `api/recommendations.py`. Frontend: aiService refresh/list, useRecommendations
  (refresh on open, poll every 4 s while pending), takenCourseService + useTakenCourses + takenCourses.js (used in
  step 4), researchStatus.js, ResearchStatusCard, new error kinds. pytest 161 pass (34 new), Jest 341 (7 new), lint 0
  errors, build ok. Playwright vs the local stack 8/8 with a planted FAKE OpenAI key: refresh -> "Checking 2 new
  courses" -> real OpenAI rejected the key -> both rows failed/invalid_key for this student only -> card points to AI
  settings; reopening doesn't re-research; no key text anywhere. Cloud (2026-12-03, user approved):
  `20261203120000_course_research.sql` pushed after a dry run; anonymous reads of course_research and taken_courses ->
  401/42501. NOT done: a real research run (bills the user's key; starts when they open Certifications after
  restarting their backend). Note: the user's own backend listens on :8000, so local
  test servers must use other ports (8001/5181).
- [x] 4/5 Recommendation cards ("I've taken this", sample data removed) - `ai-certs-4-recommendation-cards.md`
  Done 2026-12-03. Plus the user's requests: cards appear as each course's research finishes, and a toast when the
  search is done. `features/certifications/buildCertificationCards.js` (cards, counts, rowsForStudentCourses; tested),
  `CertificationCard.jsx`, CertificationsPage rewritten (sample data and getReadiness removed), app-wide
  `RecommendationsProvider` + `ToastProvider` in AppLayout (research checked across pages; toast with View link).
  Jest 345 pass, lint 0 errors, build ok, pytest 161. Playwright vs the local stack 17/17 (no AI calls except one
  fake-key lookup for "I've taken this"): cards from finished research at once while another course shows "Checking",
  the late course's card appears without reload + toast, toast with View on the Schedule page opens the new card,
  I've taken this / Undo update progress and the database, no stale "Checking" after Undo, phone layout, no console
  errors. Fixed during the check: stale research rows for removed/un-taken courses showed as "Checking"; cramped phone
  header. "Ask about this" stays disabled until step 5. No migration in this step.
  Follow-up (2026-12-03, user request): "Why" text read robotic. The extraction prompt now asks for 1-2 friendly,
  plain-language sentences to "you" (no jargon, acronyms spelled out, with a good/bad example). Saved results only change
  when re-researched, so "Look up again" (ConfirmSheet stating the cost) sends `redoAll`, which clears the student's
  research and queues their courses again. pytest 162, Jest 345, lint 0 errors, build ok. Not browser-checked; the
  new wording needs a real run on the user's key to see.
  Follow-up (2026-12-03, user decision): no company logos (trademarks; permission needed) and no letter tiles either.
  Cards show "Offered by <issuer>" under the certification name instead. `certificationDisplay.js` + its tests removed
  (no longer used). Jest 340, lint 0 errors, build ok.
  Follow-up (2026-12-03, user request, ref.png): card redesigned after the user's reference (generic field icon
  tile, not a logo; level/field chips; course list in a bordered box with Completed / semester pills; "Why this
  certification?" with an info icon). Grid is 1 / 2 / 3 columns (phone / md / xl), page is max-w-7xl, and the page
  scroll bar is hidden (`scrollbar-none` utility in index.css). Browser-checked in light and dark at 1440/1000/390px.
- [x] 5/5 Certification chat (2026-12-03) - `ai-certs-5-chat.md`
  `POST /api/ai/chat` (stateless; 20/min; 409 no_key; key problems 400, others 502), `chat()` on both providers,
  `chat_service.py` (prompt = course codes/titles + saved recommendations, no personal data; last 12 turns).
  Frontend: floating "Ask AI" button -> docked chat window on lg+ / Sheet below, starter chips, typing indicator,
  plain-text answers with source links, friendly errors + Try again, New chat; "Ask about this" sends a focused
  question. Deviation from the PRP (layout): a permanent desktop side panel would have cut the user's 3-per-row card
  grid, so the desktop chat is a docked, non-modal window instead.
  Validation: pytest 187 passed / 1 skipped (new: test_chat_providers 11, test_api_chat 14), Jest 353, lint 0 errors,
  build ok. Playwright 21/21 against the local stack with a FAKE AI provider (no real calls): desktop window, chips,
  Enter to send, history sent, focus from a card, Markdown/HTML shown as text, safe source links, error + retry, New
  chat, Escape, prompt contains course codes but no email/user id/key, phone button above the tab bar, phone sheet.
  Not done: a real chat with the user's key (needs the user's OK; costs a few requests).
- [x] AI certifications feature (all 5 PRPs) complete, pending the user's real-key chat check.
- [x] Fix (2026-12-03, user report): after research failed for lack of credit, replacing the key didn't continue the
  failed courses (the status card offered only "Open AI settings"). Now saving a new/replaced key retries failed
  courses (`refresh({ retryFailed: true })`; finished ones are kept), and key-problem failures also show "Try again
  with my key". Jest 353, lint 0 errors, build ok. Not browser-checked.

## Phase 5: Testing and Deployment

- [x] Configure frontend linting. (ESLint)
- [x] Configure Jest (replaced Vitest on 2026-11-30, professor requirement).
- [x] Configure React Testing Library. (2026-12-04)
- [x] Configure Pytest.
- [ ] Configure Playwright. (Browser checks so far were ad-hoc scripts; no config or suite in the repo.)
- [x] Test authentication and authorization. (pytest API tests, browser checks)
- [x] Test RLS policies. (pgTAP)
- [x] Test course creation and scheduling.
- [x] Test catalog search. (browser suite against the local stack)
- [x] Test certification recommendations. (pytest + Jest; browser checks with a fake AI)
- [ ] Run full integration tests.
- [ ] Prepare production environment configuration.
- [ ] Deploy the frontend.
- [ ] Deploy the backend.
- [ ] Verify the deployed application.

## Open Decisions

- [ ] Decide whether scheduling conflicts block saving. (Today they only warn; catalog search offers "Add anyway".)
- [x] Confirm or remove the seven-course semester limit. (2026-12-04: removed; replaced by SEMO credit-hour limits.)
- [x] Define supported academic terms. (2026-12-02, PRP `semester-terms`: Spring / Summer / Fall + year, linked to SEMO terms.)
- [x] Decide how completed courses are tracked. (2026-12-03: "I've taken this" on recommendation cards, `taken_courses`.)
- [x] Select initial certification providers. (2026-12-02: none fixed; AI research finds them per course.)
- [ ] Confirm catalog integration requirements.

## Discovered During Work

- [x] Bug from a tester (2026-12-05): with only Spring 2027 planned, pressing Today (December) left no way back to
  the semester: the toolbar only offers adjacent semesters, December belongs to no semester so the selection didn't
  change, re-picking the same semester did nothing, and the upcoming-semester pill had been removed. Fix: the pill
  offers the selected semester whenever the visible days are outside it (AC-4.7), and re-picking the selected semester
  in the menu glides back to it (AC-4.8). The glide timeout moved into an effect so a glide can start while rendering.
  Jest 534 passed, lint 0, build ok; browser check against the local stack at 1440 and 390 wide (test account deleted).
- [x] GitHub link in Settings > About (2026-12-05, user request): "Open source" note (MIT; bug reports, pull requests,
  forks welcome) with "View CertPath on GitHub" opening the repo in a new tab (AC-12.13). Cloud migrations checked
  with `supabase migration list --linked`: all 12 already applied, no db push needed.
- [x] Password rules and show-password button (2026-12-05, user request). New passwords (sign-up, reset, Settings) need
  8+ characters with an uppercase letter, a lowercase letter, a number and a symbol, using Supabase's own character
  groups (A-Z, a-z, 0-9, `PASSWORD_SYMBOLS`); the error names what is missing (AC-1.7). Sign-in doesn't check
  the rules, so older passwords still work. Shared `PASSWORD_RULE_HINT` under every new-password box. Eye button
  (`components/ui/PasswordRevealButton.jsx` + `hooks/usePasswordReveal.js`) appears once something is typed, in
  Settings and in TextRow/FlowField (sign-in, sign-up, reset); emptying the box hides it again (AC-1.8).
  `supabase/config.toml`: `password_requirements = "lower_upper_letters_digits_symbols"`. Checked against the local
  stack: app and Supabase agree on 39 passwords (every symbol, €, accents); test accounts deleted afterwards.
  Jest 524 passed, lint 0, build ok; browser check of Settings at 1280 and 390 wide.
- [ ] Open: set Password requirements to "Lowercase, uppercase letters, digits and symbols" on the Supabase Cloud
  project (Authentication -> Providers -> Email); config.toml only covers the local stack.
- [x] Dependabot alerts (2026-12-05, user request): 11 open, all dev-only (ESLint/Jest); `npm audit --omit=dev` = 0.
  `npm audit fix` (no --force) in frontend: cross-spawn 7.0.6 -> 7.1.2, eslint 10.14 -> 10.16 (lockfile only),
  closing the critical/high cross-spawn alerts (#9, #11, #12). Added `.github/dependabot.yml` (npm frontend, scraper,
  root; pip backend; github-actions) and a README note. Jest 521 passed, lint 0, build ok.
- [ ] Open: glob (<=14.0.5) and minimatch (<=11.0.7) alerts in frontend and backend/scraper, moderate, dev-only (Jest's
  own dependencies; `npm audit fix --force` would downgrade babel-jest, so not used). Wait for a Jest release, try npm
  `overrides`, or dismiss as tolerable risk on GitHub.
- [ ] Deployment (planned 2026-12-05, user request): `docs/DEPLOYMENT_PLAN.md`. Frontend on Vercel, backend on
  Render (one always-on instance: background research and the in-memory rate limiter rule out serverless), Supabase
  Cloud unchanged. Before starting: move "deployment" out of SPEC.md's Won't list; code changes needed are only
  `frontend/vercel.json` (SPA rewrite) and `render.yaml`. Not started.
- [x] GitHub Actions CI (2026-12-05, user request): `.github/workflows/ci.yml` on push to main, pull requests and
  by hand. Jobs: frontend (lint, Jest, build), backend (pytest), scraper data (Jest), database (local Supabase stack
  with only db/auth/REST/gateway: pgTAP, frontend + backend integration tests with the stack's demo keys and a
  generated Fernet key). No repository secrets. README badge + "Continuous integration" section. Checked before
  pushing: every suite passes in a clean clone without .env files, and the database steps pass locally.
- [x] GitHub issues check (2026-12-05, user request): issues #1-#8 (user stories, titles only) all map to built
  features. #2 "remove courses" had no test for removing your own class: added AC-3.11 with
  `CourseDetails.test.jsx` (confirm first, Cancel removes nothing) and `hooks/usePlannedCourses.test.jsx` (a removed
  class leaves the list; a failed delete keeps it). Each issue gets a comment linking its ACs and is closed.
  Jest 521 passed / 5 skipped, lint 0. `.vscode/settings.json` (personal editor setting, committed by mistake on
  2026-12-04) is no longer tracked; `.vscode/` is git-ignored and the local file is kept.
- [x] First-semester card (2026-12-05, user request): the Schedule page's "Set up your first semester" card stretched
  across the page and sat at the top. It now matches the Certifications "add a key" card (KeyRequired: max-w-xl,
  same padding, icon and full-width button) and is centered under the greeting (my-auto, so short screens scroll
  instead of clipping). Browser check at 1916x991, 390x700 and 1280x520: centered, page never taller than the window.
- [x] Test fixes after the full-term scrape (2026-12-05). `test_import_semo_courses.py` imported
  `backend.scripts...`, which only resolves from the repo root; it now imports `scripts...` (conftest puts `backend/`
  on the path). The scraper test read the deleted `semo_schedule_202720_CY.json`; it now reads
  `semo_schedule_202720_ALL.json` and allows what a whole term really has: sections with no meetings (internships),
  and Saturday/Sunday days (S/U). The CS-only check became "many subjects, CS among them". The new
  ranking migration applied locally; pgTAP 8 files / 116 tests pass, `catalog_search.test.sql` included.
- [x] Cleanup (2026-12-04, user request): folder structure. The user moved the scraper to `backend/scraper/` and the
  scraped JSON to `backend/data/`; fixed what that broke: the scraper now writes to `backend/data/` from any working
  directory (it wrote `scraped_data/` in the current folder), its test reads from there, the importer's usage line,
  README and `docs/project-structure.md` (rewritten for the current tree). Scraper package renamed
  `certpath-semo-scraper` (was `playwrite-test`). Removed (user approved): unused root `@supabase/supabase-js` and
  `dotenv` (root keeps only the Supabase CLI; package.json description fixed), Vite starter files (`frontend/README.md`,
  `src/assets/`, `public/icons.svg`), `.claude/PRPs/EXAMPLE_multi_agent_prp.md`, empty `.claude/context/docs/` and
  `supabase/snippets/`, generated `frontend/coverage/` (now git- and lint-ignored), and the Context Engineering
  template half of README.md (added a folder layout and scraper section). LICENSE: MIT, Copyright (c) 2026 Humphrey
  Boahen. Kept: root `node_modules` (Supabase CLI), root `.env` (importer), the two odd migrations (cloud history).
  Jest 468 passed / 5 skipped, lint clean (0 problems), build ok, pytest 201 passed / 1 skipped, importer dry run on
  `backend/data/` ok. Scraper tests not run (`backend/scraper/` has no node_modules yet; `npm install` there first).

- [x] Changed (2026-12-04, user request, modelled on the user's example_doc / example_test): docs/ is now
  `SPEC.md` (problem, users, Must F1–F7 / Should F8–F11 / Won't, business rules, constraints, pitch), `ACCEPTANCE.md`
  (78 criteria AC-1.1 – AC-11.5 in Given/When/Then plus a human demo checklist) and `TASKS.md` (build slices with an
  honest done status); course documents moved to `docs/course/` with clean names; the earlier per-feature
  `docs/specs/` and `docs/project-structure.md` were folded in and removed. Every AC has a test named after it: 79
  Jest/pytest tests renamed in place (`it('AC-3.4 …')`, `test_ac_7_2_…`; behavior unchanged); AC-2.7 and AC-3.10
  cite existing pgTAP assertions (not renamed: Docker wasn't running). Jest 468 passed / 5 skipped, pytest 201
  passed / 1 skipped; 59 AC IDs in Jest + 17 in pytest. Not committed yet.

- [x] Added (2026-12-04, user request): Settings page `/settings` (F12, AC-12.1 – AC-12.11). Sections: Profile (moved
  from the avatar-menu sheet; ProfileSheet removed), Account (email, sign-in methods, change password for email accounts,
  sign out), AI assistant (AiSettingsSheet became `components/settings/AiSettingsPanel.jsx`; the Certifications chip,
  KeyRequired, ResearchStatusCard and chat now navigate to /settings#ai with a "Back to Certifications" link; key-save
  retry and sharing refresh moved to `components/settings/AiSettings.jsx`), Calendar (show full day, now wired to the
  calendar; highlight conflicts), Appearance (System/Light/Dark: dark tokens and Tailwind `dark:` now key off
  `data-theme` on <html>, set before first paint by an inline script in index.html and kept in sync by `lib/theme.js`),
  About, Delete account (type DELETE; `DELETE /api/me` in `backend/app/api/me.py` + `app/services/account.py` deletes
  the Auth user with the secret key in the `apikey` header per Supabase docs; Postgres cascades every student table;
  503 without the key, 502 on failure, 3/min). Avatar menu: Profile -> /settings#profile, Settings enabled.
  Device preferences in localStorage (user choice). Jest 493 passed / 5 skipped, pytest 213 passed / 1 skipped, lint 0,
  build ok. AI browser check (mocked services) 18/18, light/dark/phone, no console errors. Not committed.
- [x] Discovered (2026-12-04): Supabase's docs don't confirm that the Auth admin "delete user" endpoint accepts the new
  `sb_secret_` keys (they say "requires a service_role key"). Implemented per the documented header rule and tested with
  mocked HTTP. Resolved 2026-12-05: the user deleted a throwaway account end to end and it was removed from the database.

- [x] Changed (2026-12-04, user request): Settings page no longer scrolls as a whole: the title and section list stay
  put and only the cards scroll; the section list highlights (bold + soft background, aria-current) the section being
  read (`features/settings/sectionSpy.js`, AC-12.12); clicking a section scrolls the cards, not the page.
  Fixed (user report: "the screen becomes totally black or white after choosing a theme"): not a theme or paint bug.
  The theme cards' visually hidden radios had no positioned ancestor, so they sat ~2000px down the page and made the
  document scrollable; clicking a card focused the radio and the browser scrolled the whole app out of view, leaving the
  bare background. Fix: theme cards and the shared CHOICE_ROW (school / career goal rows, also used in onboarding) are
  `relative`, and the settings scroll area is `relative` too, so nothing inside can make the page scrollable. No reload
  needed. Browser check (mocked services) 28/28 at 1280x800, 1366x600 dark, 390x844: page never scrolls, document height
  = window height, title and list stay put, highlight follows scroll and clicks, theme switch paints the full app.
  Jest 500 passed / 5 skipped, pytest 213 / 1 skipped, lint 0, build ok. Not committed.
- [x] Improved (2026-12-05, user request): Settings section navigation is available as a pinned horizontal scroller on
  mobile and retains the desktop sidebar; career-goal choices use a compact two-column accessible radio-card layout
  in Settings; AI key-load errors now explain whether the connection/settings check failed and keep the retry action.
  Browser-checked at phone and desktop widths. Frontend Jest 514 passed / 5 skipped, changed-file lint clean, build ok
  (existing large-bundle warning). Not committed.
- [x] Improved (2026-12-05, user request): the mobile Settings section strip now scrolls the active tab into view as
  the student scrolls through cards, with enough inset to keep the selected tab readable. Reworded profile, account,
  AI, calendar, appearance, about, and delete-account copy; AI privacy text now accurately includes questions typed
  into chat while clarifying that name and email aren't sent. Browser-checked at 390x844 going to Delete account and
  back to Profile. Jest 86/86, changed-file lint clean, build ok (large-bundle warning). Not committed.

Record new issues and tasks here using:

- Date
- Description
- Priority
- Related feature
- Resolution or next action

History of finished work. Open items live in "Open Items" above.

- [x] Changed (2026-12-04, user request): the SEMO scraper selects every available subject in one Banner search and
  saves the combined results as `semo_schedule_<term>_ALL.json`. Importer examples updated; scraper tests 15/15 pass.
- [x] Fixed (2026-12-05, user request): the SEMO scraper locates the five-digit CRN instead of assuming it immediately
  follows the first title segment, preserving hyphenated thesis titles. Parser tests pass (9/9).
- [x] Changed (2026-12-04, user request): calendar event cards keep the course label bold, replace the visible title
  with time when the block has room, and prioritize location on shorter blocks; the accessible label retains the
  course title and full event details. PL 120 was previously verified in Playwright; updated calendar tests 11/11 pass,
  lint passes, and the production build passes.
- [x] Fixed (2026-12-04, user report): the profile menu was in the same stacking layer as the sticky calendar header,
  allowing the header to cover menu items on phones. Raised the top bar above the calendar; verified the full menu is
  visible over the calendar at a 440px viewport, and lint/build pass.
- [x] Changed (2026-12-04, user request): the floating calendar shortcut now only offers "Today" when today's date is
  off screen; switching semesters remains available through the semester selector and calendar controls. Removed the
  unused upcoming-semester shortcut helper. Targeted calendar/semester tests 61/61 pass; lint and build pass.
- [x] Changed (2026-12-04, user request): Course Details now shows compact meeting days (e.g. `MWF`, `TuTh`) with full
  lowercase times (e.g. `3:00pm - 4:15pm`), course dates in a separate Dates row, and location in its own row with a
  house icon.
  Targeted time/course-detail tests 56/56 pass; lint and build pass; verified visually with PL 120.
- [x] Changed (2026-12-05, user request): the SEMO importer now reports the source JSON line where a failing course
  record starts, alongside its record index and meeting number. CLI dry-run regression test passes.
- [x] Changed (2026-12-05, user request): both dry-run and real imports report every invalid course record and a
  valid/invalid tally, including a zero-invalid tally; invalid real imports abort before database access. Regression
  tests pass (3/3). Dry-run of the 202730 export validated 456 sections with 0 invalid records and 443 meetings
  (376 without set times); no database changes were made.
- [ ] In progress (2026-12-05, user request): rank catalog course-code matches ahead of title-only matches across
  pages. Added an authenticated SECURITY INVOKER search RPC and frontend ranked-id fetching; focused tests (24/24),
  ESLint, and production build pass. pgTAP and applying the migration remain pending because the local Supabase
  stack cannot start without the Docker Desktop engine.
- [x] Changed (2026-12-05, user request): when a catalog search finishes loading, reset the results scroller to the
  top so the first match is immediately visible. Catalog search component tests pass (23/23), ESLint and build pass.
- [x] Changed (2026-12-05, user request): catalog cards now label a `WEB`-only room as "Online" (case-insensitive),
  while continuing to show physical rooms instead of the online marker for flex sections. Catalog search tests pass
  (24/24) and ESLint passes.
- [x] Changed (2026-12-05, user request): the SEMO importer accepts meetings with a valid time but no days, or days
  but no time, retaining the raw source values and parsed fields. The app treats these meetings as unscheduled, so
  they do not create calendar blocks or conflicts; a course with no scheduled meeting can still appear as TBA / no
  set time. Dry-run and normal-import reports now warn per incomplete meeting with its source line, course, section,
  CRN and missing pairing, plus counts by case; warnings do not block import. Parser/importer tests pass (66/66).
  The 202710 dry run reported 3 meetings with time but no days and 1 with days but no time; all 2,488 sections and
  2,709 meetings validated, with no database changes.
- [x] Changed (2026-12-05, user request): the next-semester button (e.g. Summer 2027) sits beside the
  3-day/5-day/week switch on desktop; on phones it moves to the row beneath the switch, aligned right opposite the
  previous-semester button. Added a responsive toolbar regression test; frontend tests pass (512), ESLint and
  production build pass.
- [x] Research cost (user decision, 2026-12-03): cheaper lookup models (Sonnet 5.5 / gpt-5.4-mini, verified on the
  providers' docs), shared research for catalog courses (`shared_course_research`, written only by the backend with
  the secret key), and asking before more than 3 paid lookups. pytest 198 / 1 skipped, Jest 356, lint 0 errors,
  build ok, pgTAP 6 files / 106 tests. Playwright 9/9 locally with a fake AI: free copy, ask-first card, nothing looked
  up before the OK, official catalog title used (student-typed text never sent), catalog results shared and
  non-catalog not, a second student gets a shared course free.
  Pushed to the cloud 2026-12-03 (user approved). The user added `SUPABASE_SECRET_KEY` to backend/.env.
- [x] Shared results opt-in (2026-12-03, user request): off until chosen; one-time card on Certifications + switch in
  AI settings; opting out = no pool reads or writes, every course looked up with the student's key and shown only to
  them. Migration `20261204100000_profile_research_sharing.sql` (column on profiles; existing own-row policies).
  pytest 201 / 1 skipped, Jest 361, lint 0 errors, build ok, pgTAP 7 files / 111 tests, Playwright 12/12 (fake AI).
  Pushed to the cloud 2026-12-03 (user approved).
- [x] Changed (2026-12-04, user decision): REQ-4 is now SEMO's credit-hour limits instead of the 7-course cap
  (removed: `MAX_COURSES_PER_SEMESTER`, `isSemesterFull`, `SEMESTER_FULL_ERROR`). New
  `frontend/src/features/schedule/creditLoad.js`: Fall/Spring up to 18 normal, 19-20 needs advisor approval, above 20
  refused; Summer up to 9 normal, 10-13 approval, above 13 refused; custom-named semesters have no limit; courses
  without credits count as 0 and are always allowed. `validateClassForm(form, courses, semester)` puts the error on
  Credits (checked against the semester the class is saved into, the edited course left out); the Add class sheet
  shows an advisor note under Credits while typing and a notice when the semester is at its maximum; catalog search
  refuses an over-limit section on its row and notes "needs advisor approval" before adding; the summary card notes
  an approval-level (or over) load. TC-07 rewritten for the credit rule (`tests/features/schedule/creditLoad.test.js`).
  Jest 372 passed / 5 skipped, lint 0 errors, build ok. Not yet checked in a browser.
  Follow-up (2026-12-04, user request): the summary card's credit ring fills toward the term's normal maximum
  ("9 of 18 credits" fall/spring, "of 9" summer; 18 for custom-named semesters) instead of a fixed target.
- [x] Added (2026-12-04, user request): React Testing Library. Dev dependencies `@testing-library/react` 16.3,
  `@testing-library/dom` 10.4, `@testing-library/user-event` 14.6, `@testing-library/jest-dom` 8.0 (its Vitest peer is
  optional; loaded via `jest-dom/jest-globals`), `jest-environment-jsdom` 30.5, `@babel/preset-react` 8.1.
  `jest.config.js` now has two projects: "unit" (Node, `tests/**/*.test.js`, unchanged) and "components" (jsdom,
  `tests/**/*.test.jsx`, setup `tests/setupComponentTests.js`, which also gives jsdom Node's TextEncoder/TextDecoder
  for react-router). First suite `tests/components/courses/AddClassModal.test.jsx` (21 tests): save with quick fill,
  online class, extra meetings (max 4), tabs, closing, required/format/duplicate/time/date errors with focus and
  accessible descriptions, save failure, credit limits (fall, summer, at-max notice, 8th course OK), dates moving a
  class to Spring (and its credit limit), editing. CatalogSearch is mocked (Supabase needs Vite's import.meta.env).
  Jest 393 passed / 5 skipped, lint 0 errors, build ok; disconnecting the form's credit check fails 3 of the tests.
  Follow-up (2026-12-04, user request): 57 more component tests in `tests/components/`: CatalogSearch (15: term
  linking, wrong-term notice, debounced search, row details, Add / Add anyway / In plan, search and add errors, credit
  note and refusal; services mocked, hooks real), SemesterSelector (9: mouse, arrows/Home/End with wrapping, Enter,
  Escape, Tab, outside press), ConfirmSheet (8, also Sheet: focus on Cancel, Escape, backdrop, Tab trap, inert app root,
  focus back to the opener), AiSettingsSheet (12: password field, trimmed key, saved key shown only as its hint, Replace,
  provider switch drops a typed key, friendly errors, remove with confirmation, sharing switch doesn't submit),
  SignInPage + ForgotPasswordPage (13: sign-in and return address, unsafe return address ignored, Google button,
  show password, validation, wrong password clears and refocuses, network error, reset link with the same reply for
  unknown accounts, rate limit). Jest 450 passed / 5 skipped, lint 0 errors, build ok; making forgot-password reveal
  unknown accounts fails a test. Notes: an email input strips surrounding spaces and fails the browser's own email
  check in jsdom; Enter in the sign-in form isn't simulated because its button is linked with form="sign-in-form".
- [x] Changed (2026-12-04, user request + reference image `image.png`): Search Catalog lists the term's classes as
  soon as it opens (no typing needed) and loads them a page at a time (25 courses per page) as the end of the list
  scrolls into view (IntersectionObserver, 400px early; "Show more classes" button as fallback), so it scales to
  every class SEMO offers. Typing 2+ characters searches (also paged); clearing returns to the full list. Results are
  one card per section, styled after the user's reference: "CS 155 01" + info button (CRN, credits, room, dates),
  title, compact meeting lines ("MW, 12:30pm - 1:45pm", "TBA"), instructor, Add at the bottom right; overlap,
  advisor-approval and error notes kept. A subject filter was tried and removed at the user's request (doesn't scale
  to all subjects). New: `services/catalogService.js` `fetchCatalogPage` (replaces `searchCatalog`),
  `hooks/useCatalogSearch.js` rewritten (paged, stale responses ignored), `features/schedule/catalogDisplay.js`,
  `components/courses/CatalogSectionCard.jsx`. Not in the reference build: the "Spring / Fall" offered-in chips and
  instructor ratings (no such data; not invented) and the filter icon. Jest 468 passed / 5 skipped (catalogDisplay
  unit tests + 26 CatalogSearch component tests), lint 0 errors, build ok. Screenshots (temporary preview page with
  sample sections, deleted afterwards) in dark desktop and light phone; scrolling auto-loaded the second page; no
  console errors. Not yet checked against real Supabase data.
  Follow-up (2026-12-04, user request): only the cards scroll; the search box (and the sheet's title and tabs) stay
  in place. `Sheet` has a new `scrollContent` prop (false = flex column that never scrolls itself); AddClassModal sets
  it on the catalog tab only, and the card list is its own scroll area (also the IntersectionObserver root, so the
  next page still loads 400px early). Removed the "Spring 2027 classes. Scroll, or search…" line (the status line is
  empty over the full list; search still shows counts). Jest 468 passed / 5 skipped, lint 0 errors, build ok.
  Browser check (temporary preview page, deleted): 24/24 at 1280x800, 390x700 and 320x568: list scrolls inside a
  fixed sheet, search box stays visible, next page loads by scrolling, search works from a scrolled list, Manual Entry
  still scrolls the whole sheet; no console errors.
  Follow-up (2026-12-04, user request): removed the horizontal scrollbar (the list's `-mx-1 px-1` overflowed the
  scrolling tab panel by 4px each side; earlier headless checks hid scrollbars). The card list and tab panel now clip
  sideways (`overflow-x-hidden`), long titles and room names wrap. Browser check WITH real scrollbars and an extra
  long-content sample: 32/32 at 1280x800, 1366x600, 390x700, 320x568 (no horizontal scroll on list, panel, sheet or
  page; vertical scroll kept; sheet inside the window; search box visible); no console errors.

### November 12, 2026

- [x] Fixed the calendar's duplicate scroll areas, time alignment, event overlap layout, continuous date scrolling, and responsive presentation. Verified desktop/mobile browser behavior, ESLint, and production build.
- [x] Refined the Schedule and Certifications interfaces with a cohesive Apple-inspired dark visual system; verified desktop/mobile rendering, interactions, ESLint, and production build.
- [x] Kept the semester selector menu within the viewport on narrow screens; verified its bounds from 320px to 1024px.
- [x] Improved small-screen calendar controls, event readability, scroll affordance, visible date range, and initial time positioning. Verified mobile/desktop views, initial scroll behavior, and ESLint/build.
- [x] Make the desktop sidebar collapsible and replace the Add menu with a single circular Add Class action. Verified desktop/mobile behavior, semester creation access, dialog focus, ESLint, and production build.
- [x] Switched the interface to a light theme (white surfaces on a soft gray canvas, pill controls, pastel course colors) and moved the Add Class circle above the + button with a plain-text label. Verified ESLint, build, and desktop/mobile rendering.

### November 12, 2026

- [x] Added `docs/project-structure.md` to document the current repository layout.
- [x] UI polish pass + rotating quirky greetings. PRP: `.claude/PRPs/generated/ui-polish-and-greetings.md`. Priority: Medium. Related: Dashboard, Calendar, Certifications. Phase 0 done (2026-11-12): Vitest 5.1.0 installed, `npm test` = `vitest run`; lint and build pass; `npm test` reports "No test files found" until Phase 2 adds tests. Phase 1 done (2026-11-12): semantic color/shadow/radius/type/motion tokens in `index.css`, Inter font + theme-color + `viewport-fit=cover` in `index.html`, unused `tailwind.config.js` removed (build output identical without it), all components moved to tokens, uppercase micro-labels removed except calendar weekdays, 12px minimum text (11px calendar hour labels). Lint, build and grep gates pass; visual check in a browser still pending. Phase 2 done (2026-11-12): `lib/time.js`, `features/schedule/scheduleStats.js`, `features/greeting/{greetingLines,pickGreeting}.js` with 49 Vitest tests passing; `CalendarGrid.jsx` now imports the shared `timeToMinutes`/`getCourseDays`. Phase 2.5 done (2026-11-12): courses use `meetings[]` (`features/schedule/courseModel.js`); stats, conflicts and greeting contexts are meeting- and date-range-aware; the calendar lays out events per date; "Online / no set time" row; Add Class "No set time (online)" option plus an end-after-start check; Course Details lists every meeting. 79 Vitest tests, lint and build pass; verified in a headless browser (25 checks incl. CS101 on exactly 17 Thursdays Jan 21–May 13 2027, no console errors). Phase 3 done (2026-11-12): rotating greeting (`components/dashboard/Greeting.jsx`, `hooks/useGreeting.js`, `features/greeting/greetingSession.js`) and semester summary card with credits ring, classes, hours/week and next class (`components/dashboard/SemesterSummary.jsx`, `components/ui/ProgressRing.jsx`, `hooks/useNow.js`); Course Details shows the semester name. 96 Vitest tests, lint and build pass; 26 browser checks pass (first visit, reload, 6 sessions without repeats, class-soon, late-night, conflict, empty semester, mobile, no console errors). Phase 4 done (2026-11-12): `components/ui/Sheet.jsx` (bottom sheet on phones / centered dialog on desktop, enter+exit animations, drag-to-dismiss grabber, Escape, backdrop click, focus trap + restore, inert app root, scroll lock, nesting), `SegmentedControl.jsx` (sliding pill; toggle-button and ARIA-tabs variants) and `ConfirmSheet.jsx`; all three modals use Sheet; Course Details asks before removing a class (pulled forward from Task 6.2). Fixed a calendar bug where switching view (e.g. Week -> 5 day) jumped back a week due to scrollLeft rounding. 96 Vitest tests, lint, build pass; 27 Phase 4 browser checks pass and the Phase 2.5/3 checks still pass. Follow-up (2026-11-12): semester dropdown rebuilt as an accessible menu button (menuitemradio items with a checkmark, "Add semester" menuitem, pop-in animation, arrow keys/Home/End, Escape and outside-click close, focus returns to the button); Add semester trims/collapses spaces before the duplicate check, caps names at 40 characters (matches the planned DB constraint) and shows a current example. 24 menu browser checks pass; earlier suites still pass. Phase 5 done (2026-11-12): calendar polish — current-time line (`NowIndicator.jsx`), weekday + day-number header with today in an accent circle (and a full date for screen readers), hour labels centered on grid lines, dimmed empty weekends, event blocks with a left bar only, 12-hour times and content that adapts to block length, selected class lifts instead of a ring, per-date conflict highlighting (red bar, hatch, icon) and a "N conflicts" chip; pure logic moved to `features/schedule/calendarLayout.js`. `findConflicts` now ignores a shared weekday that never occurs inside both date ranges. Both calendar issues discovered earlier are fixed: the first vertical position now covers the earliest class in the visible week, and selecting a semester jumps to today (if it's in that semester or nothing is dated) or to its first class (Today button uses the same mechanism). Rose removed from the course palette (reads as "conflict"). 119 Vitest tests, lint, build pass; 29 Phase 5 browser checks plus all earlier suites (131 checks total) pass. Follow-up (2026-11-12): the current-time line is hidden outside the 6 AM–11 PM grid. A full-day mode was tried, but the user prefers the 6 AM–11 PM default, so it stays the default and full day is kept behind `CalendarGrid`'s `showFullDay` prop (not in the UI yet). 31 Phase 5 checks and all earlier suites pass. Phase 6 done (2026-11-12): Add class form rebuilt as iOS grouped rows with multiple meetings per course, per-meeting "No set time" switch, Mon–Sun day chips, MWF/TTh presets, inline per-field errors with focus on the first one (validation rules/messages unchanged; logic in `features/schedule/classForm.js`); Course Details has a header tinted in the course colour, grouped meeting/detail rows, CRN/section rows for catalog courses, and a "Remove class" text button (confirm button now reads "Remove"); sidebar replaced by `TopBar.jsx` (logo, Schedule | Certifications links, profile avatar) and `ProfileMenu.jsx` (Profile/Settings/Sign out, disabled until auth); iOS-style tab bar; single-tap add button; semester credits pill removed; shared `useMenuButton` hook for both menus; Certifications page with hero count, provider monogram tiles, readiness rings and a disabled "View details · Soon". `Sidebar.jsx` deleted. Also fixed: pages had two h1s and Certifications had a nested <main>. 149 Vitest tests, lint, build pass; 54 Phase 6 browser checks plus all earlier suites pass. Follow-up (2026-11-12, user requests): the top bar now shows on phones too (logo + avatar only; the tab bar still handles navigation), replacing the per-page avatars; the Add class form has optional "Class dates" (Starts on / Ends on) that apply to every meeting, with "End date must be on or after the start date" validation. Fixed while verifying: date errors didn't clear when corrected, and the phone avatar landed in the middle grid column. 154 Vitest tests, lint, build pass; 62 Phase 6 checks plus all earlier suites pass.
- [x] Fixed (2026-11-12, user report: "the calendar can't be read" at 375x667): only ~1.1 hours of grid were visible because the fixed layout left the calendar whatever height the greeting and summary didn't use. On phones and short windows (`compact:` variant = narrower than 768px or shorter than 720px) the Schedule page now scrolls as a whole and the calendar gets a near-full-screen height; vertical scrolling hands off between calendar and page at the calendar's top/bottom. Also: one-row calendar toolbar with a short range label ("Nov 19 – 21"), shorter day header and icon+number conflict chip on phones, tighter summary card. Measured: 375x667 now shows 2.3 h on load and 6.4 h when scrolled to the calendar (was 1.1 h); 320x568 4.8 h; 1366x657 6 h; 1440x900 unchanged. 157 Vitest tests, lint, build and all six browser suites pass.
- [x] Changed (2026-11-12, user choice): the semester selector now sits on the greeting headline's line on every screen size (compact pill on phones, full size from sm), passed to `Greeting` as `trailing` so it isn't re-mounted when the greeting changes; its menu is right-aligned. Also fixed summary stat labels truncating at 320px. Verified at 320, 375, 700 and 1440px; all suites pass. Next action: Phase 7.
- [x] Phase 7 done (2026-11-12): dark mode follows the OS theme. Dark tokens in `index.css`, plus new `accent-fill` / `danger-fill` tokens for solid backgrounds behind white text (in dark mode no single colour is readable both as text on near-black and under white text); dark `surface-raised` is darker than `surface` (deviation from the PRP's #2c2c2e) so empty weekends stay "quieter"; dark variants on course colours and provider tiles; `color-scheme: light dark` for native pickers; darker sheet backdrop. axe-core colour-contrast audit on 10 screens/sheets × light/dark × desktop/phone found and fixed: hint text (ink-faint → ink-muted), unselected segmented-control labels (ink-muted → ink-soft), red text on pale red (light danger #d92d20 → #c4291c, dark #ff6961 → #ff8a80) and green "Planned" chips (success #15803d → #166534). Now 0 contrast failures. 158 Vitest tests, lint, build, grep gates and all seven browser suites (207 checks) pass. Next action: Phase 8 (docs) — or Phase 9.
- [x] Phase 8 done (2026-11-12): README.md now opens with a CertPath section (status, Node 22.12+ requirement, `npm run dev` / `npm test` (= `vitest run`) / lint / build, env vars, Inter font from Google Fonts with system-font fallback, design tokens, dark mode, rotating greeting and how login must call `resetGreeting()`); the original Context Engineering guide is kept below it. `greetingLines.js` header documents where each greeting piece lives and when the greeting changes (explicit `resetGreeting()` after sign-in and on sign-out, never on Supabase `SIGNED_IN`). `docs/project-structure.md` frontend tree updated (it still listed the Vite starter files). Fixed a stale `index.css` comment pointing course colours at `hooks/useCalendarState.js`. Out-of-scope items recorded below. Still template: `LICENSE` and the root `package.json` description (see the October 31 audit). Next action: Phase 9 (ask before any cloud push).
- [x] PRP changed (2026-11-12, user request): auth and onboarding moved out of Phase 9 (old 9C) into a new Phase 8.5 that runs first: email + password, "Continue with Google" and "Continue with Microsoft" (Supabase OAuth; Microsoft replaced Apple at the user's request), a `profiles` table with RLS + pgTAP tests, and onboarding (first name, school, major, career goal). Needs from the user before 8.5D/E: a Google Cloud OAuth client; a Microsoft Entra app registration (any organizational directory + personal accounts; its client secret expires, so record the date); and confirmation of the onboarding defaults (only first name required, school list = SEMO + Other, career goal options). Some universities block third-party consent for school Microsoft accounts; those students use Google or email. Priority: High. Related: Authentication, Onboarding.
- [x] Phase 8.5 done (2026-11-12): auth and onboarding. Supabase client fails with a clear message if `VITE_SUPABASE_*` is missing and uses PKCE; `services/authService.js` (sign up with first name, email sign-in, Google/Microsoft OAuth, sign out, reset/update password) with all error text from `features/auth/authErrors.js` (bad credentials never reveal whether the email exists); `AuthProvider` (session + profile, PASSWORD_RECOVERY -> /update-password, greeting reset on SIGNED_OUT only); pages /sign-in, /sign-up ("Check your email" state), /forgot-password (same reply for unknown emails), /update-password, /auth/callback, /onboarding (4 steps: name required; school = SEMO or Other, major, career goal skippable; Back, progress); route guards in `features/auth/RouteGuards.jsx` (one file instead of the PRP's separate RequireAuth/RequireOnboarding files; also `PublicOnly`); deep links remembered across sign-in, including the OAuth round trip (sanitized, no open redirects); "Continue with Google / Microsoft" buttons follow each brand's colours, are hidden unless listed in `VITE_AUTH_PROVIDERS`, and re-enable after 10 s if the redirect fails; avatar menu shows name + email, Profile opens a sheet to edit the answers, Sign out works (Settings still "Soon"); greeting uses `getFirstName(user, profile)` and shows "Welcome aboard, {name}" after onboarding. Migration `20261112220000_profiles.sql` (owner-only RLS, no API delete, CHECKs match the form, updated_at trigger) + pgTAP `supabase/tests/database/profiles_rls.test.sql` (17 tests pass). `config.toml`: site_url localhost:5173, redirect URLs (plus `localhost:*` entries for local dev only), `[api] external_url = http://localhost:54321` (Microsoft rejects 127.0.0.1), 8-char passwords, email confirmation on, Apple block replaced by disabled Google/Azure blocks with env-var secrets. Fixed while testing: the callback page lost the "Sign-in was cancelled" message under React's dev double-run of effects; focus after a failed sign-in; Profile sheet not returning focus to the avatar (an `autoFocus` input). 194 Vitest tests, lint and build pass; new browser suite against the local stack (sign up -> Mailpit -> onboarding, sign in/out, wrong password, reset password, RLS from the browser, callback errors, OAuth buttons with intercepted provider calls, 320/375px layout, axe contrast light + dark on every new screen) passes 84/84; the seven earlier suites (207 checks) pass with a signed-in fixture. Not done (needs the user): Google and Microsoft end to end (no OAuth apps yet); cloud dashboard settings; `db push` of the profiles migration. Next action: Phase 9 (ask before any cloud push).
- [x] Changed (2026-11-12, user feedback on Phase 8.5): Microsoft sign-in removed for now; Google enabled (`VITE_AUTH_PROVIDERS=google` added to `frontend/.env.local`; the user configured Google in the Supabase dashboard). Sign-in/sign-up/onboarding redesigned: `/welcome` with one "Get started" button and "Already have an account? Sign in"; `/get-started` asks the four questions first and ends with "Save your plan" (Google or email + password; "Check your inbox" with a 30 s resend); answers are a localStorage draft (`features/onboarding/onboardingDraft.js`, 7-day expiry, cleared on sign-out) that `/onboarding` saves once signed in; `/onboarding` still asks the questions when there is no draft. New `components/flow/` UI (full-screen steps, progress bar, big fields, option cards, pinned button) used by sign-in and password screens too; old SignUpPage/AuthLayout removed. 198 Vitest tests, lint and build pass; redesigned browser suite 95/95 against the local stack (incl. axe contrast light/dark at 1280 and 320px); earlier suites 207/207. Real Google sign-in verified 2026-11-13 (see below).
- [x] Verified (2026-11-13): real Google sign-in against the CLOUD project with Playwright (visible Chrome, the user signed in on Google's page): Google sign-in creates a session, a new account lands on /onboarding with the Google first name prefilled, finishing saves the profile and shows "Welcome aboard, {name}", sign out -> /welcome, and a second Google sign-in goes straight to Schedule. 13/13 flow checks. The `profiles` migration (20261112220000) was pushed to the cloud project with the user's approval after a dry run showed it was the only pending migration. Also fixed: `index.html` had lost its favicon link in Phase 1 (headed Chrome got a 404 for /favicon.ico); restored it and replaced the leftover Vite logo with a CertPath mark.
- [x] Phase 9 done (2026-11-13), local stack only: 9A meeting parser (`backend/app/services/meeting_parser.py`, 60 pytest tests), importer parses every meeting (bad text stops the import with record/meeting index), migration `20261113060000_normalize_section_meetings.sql` (structured time/day/date columns + CHECKs, importer RPC updated, `catalog_terms()`), local re-import of all 4 SEMO files (208 meetings; 105 with no set time = 105 TBA). 9B `20261113061000_student_plans.sql` (semesters, planned_courses, planned_meetings; owner-only RLS with parent checks) + pgTAP (31 tests; 48 with profiles). 9D mappers/services/hooks; Schedule page loads/saves from Supabase with skeleton, error + retry, and a first-semester empty state; Add semester links a SEMO term; manual add keeps the form on failure. 9E catalog search in Add class (sanitized PostgREST filter, 250 ms debounce, stale responses ignored, conflict warning + "Add anyway", "In plan", link-a-term prompt, not-a-registration note); no index needed (0.18 ms on 99 courses). Also: calendar now jumps to a semester's first class when its first dated class is added; focus moves into the search box after linking a term (Escape was lost); SEMO's "12:00 am - 11:59 pm daily" online section is treated as no set time. Docs: README, root `.env.example`, new `.claude/context/architecture.md`. 217 Vitest tests, lint and build pass; Phase 9 browser suite 48/48 against the local stack; earlier suites 207/207 via an in-memory fake API. Cloud (2026-11-13, user approved): both migrations pushed after a dry run; all four SEMO files re-imported to the cloud catalog (165 sections, 208 meetings, 105 no-set-time = 105 TBA; catalog_terms -> Spring 2027; anon refused). Left over, now PRP Phase 10: editing a saved course (10A), renaming/deleting a semester (10B), completed status (10C, needs a product decision first), `requirements.md` (10D).
- [x] Fixed (2026-11-13, user screenshots + Coursicle as inspiration): (1) overlapping classes were unreadable (two ~45px lanes in week view) -> staggered layout in `layoutDayEvents`: classes starting <30 min apart share the width, later ones are indented 20%/level on top with an opaque backing, and block content is pinned to the top (buttons centred it, hiding the label under the indented block); (2) the week view could stop mid-column ("Jan 23 - Jan 30") -> CSS scroll snapping (week: Sundays, 5-day: Mondays, 3-day: days) and the grid restores the left day by index on width/view changes; (3) labels now read like SEMO/Coursicle ("CS 480-FX2" for catalog sections, "CS 480" otherwise) on blocks, online chips, details and search. Coursicle-style Course Details (colour swatch, icon rows for time/room/instructor/credits/CRN/type/semester, red Remove pill) and search rows (clock/room/instructor icons, soft Add). Instructor now read from the catalog ("(P)" stripped). Phone toolbar: Today is icon-only and the view switcher is denser so the date range fits. Found while testing: the global reduced-motion rule (`transition-duration: 0.01ms` on *) turned on transitions for every property, so layout lagged a frame and the 3-day view opened 3 days early for reduced-motion users -> transitions are 0s under reduced motion. Academic-calendar banners (MLK Day, Classes Begin) from the Coursicle screenshot were NOT added: no official data source. 223 Vitest tests, lint, build; new regression suite 19/19; all earlier suites pass (352 checks).
- [x] Changed (2026-11-18, user request): flex sections (a class time plus an online "WEB"/TBA meeting, 52 of 165 SEMO sections) now show only their class time. New `getDisplayMeetings` / `hasScheduledMeeting` in `courseModel.js` (replaces `getUnscheduledMeetings`); the calendar's online row lists only courses with no scheduled meeting; Course Details and catalog search rows hide the online meeting too. Display only: catalog and saved plans keep every meeting. 227 Vitest tests, lint and build pass; not yet checked in a browser.
- [x] Changed (2026-11-18, user request): overlapping classes are now laid out side by side and never cover each other (replaces the Nov 13 staggered/indented layout). `layoutDayEvents` splits each cluster of overlapping classes into columns, reuses a column once it frees up, and stretches a class into free columns on its right. The toolbar's "N conflicts" chip is now a toggle (aria-pressed) that hides/shows the red hatch, red bar and warning icon on conflicting blocks; remembered per browser in localStorage (`features/schedule/calendarPreferences.js`, key `certpath.calendar.conflictHighlights`); the count stays visible and screen readers still hear "overlaps another class". 230 Vitest tests, lint and build pass; not yet checked in a browser. Note: with 3+ overlapping classes in the phone week view, blocks become narrow (compact mode shows code + time only).
- [x] Changed (2026-11-30, professor requirement): frontend unit tests moved from Vitest to Jest 30. Added `frontend/jest.config.js` (node environment, `tests/**/*.test.js`) and `frontend/babel.config.cjs` (preset-env for Jest only; `.cjs` because the package is `"type": "module"`); `npm test` = `jest`; test files import from `@jest/globals`. Jest rejects `expect(value, message)`, so 17 assertions dropped the message (hand-written messages kept as end-of-line comments). Requirement tests split out: `tests/features/schedule/courseValidator.test.js` (TC-02..TC-05, REQ-2) and `semesterManager.test.js` (TC-06, REQ-3; TC-07 is `it.todo`). 234 Jest tests + 1 todo, lint and build pass.
- [x] Done (2026-11-30, user confirmed the limit is 7): REQ-4 / TC-07. `frontend/src/features/schedule/semesterManager.js` (`MAX_COURSES_PER_SEMESTER = 7`, `isSemesterFull`, `SEMESTER_FULL_ERROR`); `validateClassForm` reports a full semester first; catalog search refuses the add on the row; the Add class sheet shows a notice when the semester is full. Frontend only: the database does not enforce the limit (a direct API call could still add an 8th course). 240 Jest tests, lint and build pass; not yet checked in a browser.
- [x] Fixed (2026-11-30, user report): Spring 2027 sections (Jan 19 – May 14) showed up in the Fall semester. Cause: Add class -> Search Catalog preselected the first catalog term (the only one is Spring 2027) for any semester, so one click linked "Fall 2026" to term 202720 and every section added went into Fall; Add semester allowed the same mismatch. Now `semesterManager.js` has `parseSemesterName` / `termMatchesSemester` (season + year must match; custom names like "My plan" and undated terms are not restricted); the link prompt only offers matching terms and explains when SEMO has none; Add semester rejects a mismatched term; a semester already linked to the wrong term shows a warning with "Unlink" instead of search (its existing courses are left alone; the student removes them and re-adds them in the right semester). Verified with Playwright against the real app + an in-memory fake API (repro fails before; 18/18 checks pass after).
- [x] Fixed (2026-11-30, user report): on small screens the semester dropdown ran past the visible area (under the tab bar at 320x568; in phone landscape, focusing the selected item scrolled the page so the menu floated over the calendar with its top cut off). `useMenuButton` now caps the menu height to the space between the trigger and the bottom of `<main>` (re-measured on resize/rotation), the menu scrolls on its own, and focus uses `preventScroll` and scrolls only inside the menu. Playwright: 8 viewports x Chromium/WebKit/Firefox x 4 and 9 semesters pass (menu inside the visible area, page not scrolled, visible items on top, End reaches Add semester); the same check fails on the old code. Keyboard navigation and the profile menu still work. 248 Jest tests, lint and build pass.
- [x] Added (2026-12-01, user request): click-and-drag panning of the calendar with the mouse (`hooks/useDragToScroll.js`). It never existed before (checked the code and all git history); the calendar only scrolled by trackpad/touch, Shift+wheel or the toolbar. Mouse only (touch and pen scroll natively); a press becomes a drag after 5 px, so clicking a class still opens it, and the click that ends a drag is swallowed; grab/grabbing cursor on fine pointers; follows the mouse in both directions with the sub-pixel remainder carried so it keeps up exactly; ends a drag on a buttonless move or lost pointer capture (button released where the page never heard it).
- [x] Changed (2026-12-01, user request): removed scroll snapping from the calendar (it replaces the Nov 13 snapping): scrolling and dragging stop exactly where the student leaves them; Today and semester jumps still line a day up with the time column. The left-edge position is now kept in fractional days, so loading more days mid-scroll doesn't jump.
- [x] Added (2026-12-01, user request): scrolling past the selected semester's dates switches the semester selector. `semesterManager.js`: `semesterDateRange` (from the name: Spring Jan–May, Summer Jun–Jul, Fall Aug–Dec, matching the catalog's term labels; custom names use their classes' dates) and `findSemesterForRange` (switches only when no visible day is in the selected semester, so a Dec/Jan week keeps Fall; then to the semester covering the middle of the visible days; never to or from a semester without dates). An automatic switch doesn't move the calendar; picking a semester yourself still jumps. Picking an empty semester outside today now jumps to the start of its dates (`getSemesterJumpTarget(courses, today, range)`) instead of today, so it isn't switched straight back.
- [x] Verified (2026-12-01): 263 Jest tests, lint and build pass. Playwright (real app + in-memory fake API): drag suite 19/19 in Chromium, WebKit and Firefox at 1280x800, plus Chromium 1024x640 and 390x844; semester auto-switch 14/14 in the same matrix; the earlier bug suites (term linking 18/18, semester menu, menu keyboard) still pass. Not checked on a real device.
- [x] Changed (2026-12-01, user request): hiding conflict highlights also hides the conflict greeting ("Uh oh" / "Small hiccup"); the session's normal greeting shows instead, also after a reload. The toggle moved from `useCalendarState` to `hooks/useConflictHighlights.js`, owned by SchedulePage and passed to both the calendar chip and the greeting (`detectContexts({ ignoreConflicts })`).
- [x] Added (2026-12-01, user request): previous/next semester buttons (`getAdjacentSemesters`, date order from `semesterDateRange`; semesters without dates are skipped). In the calendar toolbar from 640px (icon-only below 1024px); on phones a row under the toolbar with the names, because the toolbar had no room left for the date range. A normal selection, so it jumps (today if inside the semester, else its first class, else its first day).
- [x] Added (2026-12-01, user request): upcoming-semester banner under the summary (`components/dashboard/UpcomingSemesterBanner.jsx`, `findUpcomingSemester`): the soonest semester starting after today that already has classes, e.g. "Spring 2027 · first class Thu, Jan 21 · 1 class planned [Go to Spring 2027]" ("View" on phones); hidden while viewing it. 270 Jest tests, lint and build pass; Playwright features suite 21/21 in Chromium/WebKit/Firefox and at 320–1280px; drag, auto-switch and earlier suites still pass. Replaced the same day by the floating shortcut (below).
- [x] Changed (2026-12-01, user request): one floating pill at the bottom centre of the calendar, level with the + button (`components/calendar/CalendarShortcut.jsx`, `features/schedule/calendarShortcut.js`), replaces both the toolbar Today button and the upcoming-semester banner (deleted). Today off screen -> "Today" (arrow points toward today: back when scrolled ahead, forward when scrolled into the past); otherwise, if a later semester has classes -> "Spring 2027 ->" (selects it, jumps to its first class). Only shown once nothing has scrolled for 0.7s (`hooks/useScrollIdle.js`; a held, paused mouse drag still counts as moving).
- [x] Changed (2026-12-01, user request): narrow class blocks (under 72px, e.g. side-by-side conflicts on phones) show only the bare course code ("CS155") on one line, with an ellipsis if it still doesn't fit; no time line (title, location and warning icon were already hidden). 275 Jest tests, lint and build pass; Playwright shortcut suite 19/19 (18/18 on desktop, where blocks are wide) in Chromium/WebKit/Firefox at 320-1280px; features, auto-switch, drag and earlier suites updated for the pill and passing.
- [x] Changed (2026-12-01, user request): the floating "Spring 2027" pill (and the toolbar previous/next semester buttons) now glide through the dates to the semester's first class like Today does, instead of jumping; the semester is selected on arrival (or on the way, by the scroll-based switch). Smooth jumps up to 400 days past the loaded range grow the range to reach the target instead of resetting it (`MAX_SMOOTH_JUMP_DAYS` in CalendarGrid); the glide's last few pixels are corrected from the rendered column on `scrollend` (long smooth scrolls stopped 2-3px off in Chromium/Firefox). The semester dropdown still jumps instantly. The pill pops in faster: 250ms after scrolling stops (was 700ms) with a 140ms animation (`animate-pop-in-fast`; was 220ms).
- [x] Fixed (2026-12-01, found while testing the glide): long glides stuttered (one frame in ~1.7s in Chromium) because every visible-range change re-rendered the whole grid (~200ms with 400+ days). `CalendarGrid` is now wrapped in `React.memo` and the range callback is stable again (`useCallback` with only state setters as dependencies). Note: the React Compiler is NOT enabled in the Vite build (only its lint rules run), so manual memoization still matters. 275 Jest tests, lint and build pass; Playwright glide suite 13/13 in Chromium/WebKit/Firefox (desktop and phones); shortcut, features, auto-switch, drag and earlier suites pass.
- [x] Discovered (2026-11-12): pages rendered two `<h1>`s (Sidebar "CertPath" + page title). Fixed in Phase 6 (top bar logo is not an h1).
- [x] Discovered (2026-11-12): the calendar's first vertical scroll targeted today's earliest class, cutting off earlier classes in the visible week. Fixed in Phase 5.
- [x] Discovered (2026-11-12): switching to a future semester (Spring 2027) left the calendar on today. Fixed in Phase 5 (jumps to the semester's first class).
- [x] PRP extended (2026-11-12): Phase 2.5 (course model with `meetings[]`, date ranges, online/TBA meetings) runs before Phase 3; Phase 9 (normalized catalog meetings, Supabase Auth, student plan tables with RLS + pgTAP tests, catalog search) runs after Phase 8.
- [x] Discovered: `backend/requirements.txt` was UTF-16; re-saved as UTF-8 with pytest (2026-11-13).
- [x] Discovered: catalog meeting times, days and dates are stored as text; normalized in PRP Task 9A (2026-11-13).
- [x] Follow-up (PRP Phase 8.5): call `resetGreeting()` after email sign-in and on the OAuth callback page, and pass `getFirstName(user, profile)` to the greeting; store `first_name` in user metadata at sign-up and in `profiles`. Done in Phase 8.5.
- [x] Moved (2026-11-12): onboarding flow (school, major, career goal) is now part of PRP Phase 8.5E. Done in Phase 8.5.

### October 31, 2026

- PRP paths must be updated after moving planning files into `.claude/`. Resolved: `generate-prp.md` and `prp_base.md` now use `.claude/PRPs/` paths and CertPath validation commands. `execute-prp.md` had no path references.
- The original agent-team example includes TypeScript validation steps that do not match CertPath's JavaScript stack.
- The database migration and cloud connection require verification before proceeding.

Repository audit findings (2026-10-31), status as of 2026-12-04:

- Resolved: PLANNING.md and TASK.md have content (still uncommitted, see Open Items).
- Resolved: database schema and RLS live in the later migrations; `20261031192939_initial_schema.sql` is still an
  empty placeholder (see Open Items).
- Resolved: `architecture.md` created 2026-11-13. Open: `requirements.md` (see Open Items).
- Resolved: `backend/requirements.txt` (pinned), `backend/app/` and `backend/tests/` exist.
- Resolved 2026-11-12: `supabase/config.toml` site_url is `http://localhost:5173` with callback/reset redirect URLs.
- Resolved: Tailwind installed; Jest replaced Vitest; FullCalendar replaced by the custom calendar. Open: React
  Testing Library and a committed Playwright suite (see Open Items).
- Resolved: `.env.example` files exist (root, frontend, backend).
- Resolved: Vite starter files replaced; `supabaseClient.js` fails clearly on missing env vars.
- Resolved: `README.md` has CertPath content. Open: `LICENSE` and root `package.json` description (see Open Items).
- Open: empty `PRPs/` and `.claude/context/docs/` folders, committed `.claude/settings.local.json`, branch `master`
  without a remote, unfilled `.claude/features/INITIAL.md` (see Open Items).

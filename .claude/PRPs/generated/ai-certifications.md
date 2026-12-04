name: "AI Certification Recommendations (bring-your-own Claude / ChatGPT key)"
description: |
  Replace the Certifications page's sample data with AI-researched recommendations built from each student's own
  courses, using the student's OWN Claude or ChatGPT API key (required). Adds: an AI settings sheet with an
  encrypted, account-bound key; automatic recommendation cards with progress and "I've taken this"; a chat about
  certifications. First real FastAPI endpoints (with Supabase-token auth) in this project.
  Feature request: .claude/features/ai-certifications.md
  Mockup (agreed with the user): https://claude.ai/artifact/Q62gD6N9KCSVpmaawnfjfq

## Purpose
Everything an implementation agent needs to build this in one pass, phase by phase, with a gate after each phase.
Every repo file referenced was read while writing this PRP (2026-12-02); external facts come from the official docs
listed below (read on 2026-12-02) and are quoted where they matter.

## Core Principles
1. **Decisions are settled.** The feature request's "Decisions already made" list is binding. Don't reopen them.
2. **Security first:** a student's API key is a secret. It is never returned to the browser after saving, never
   logged, never used for anyone else's requests, and stored only encrypted.
3. **Same shape from both providers:** Claude and OpenAI implementations return the same validated Pydantic models,
   so the frontend can't tell which provider did the work.
4. **Progressive success:** database, then backend core (auth, crypto), then providers, then API, then frontend.
   Validate each phase.
5. **Global rules:** CLAUDE.md. JS/JSX only in the frontend; Python with type hints + Pydantic in the backend;
   files < 500 lines; tests: expected, edge and failure case per unit; never call real AI providers in tests.

---

## Goal
1. **AI settings** (a Sheet): pick **Claude** or **ChatGPT**, paste an API key, the backend tests it with a tiny
   request, encrypts it, saves it to the student's account. Afterwards the UI shows only "Saved key ending in ••7Q2"
   with **Replace** and **Remove**. One active provider per student.
2. **Key required:** without a saved key, the Certifications page shows the "Get certification recommendations"
   state (mockup "Phone: key required") and nothing else AI-related.
3. **Research:** for each of the student's courses (all planned courses in any semester + courses marked "taken")
   that hasn't been researched for THAT student, the backend asks the student's provider, with web search, which
   computer-related certifications the course prepares for, and saves the validated result for that student only.
4. **Cards** (mockup "Certifications page (desktop)"): one card per certification, built in the browser from the
   saved results: issuer monogram, name, level + field, match strength, progress ("3 of 4 related courses"),
   course rows (on your plan + semester / taken / not yet + "I've taken this"), a "Why" line, "AI-suggested · N
   sources" (expands to the source links), "Ask about this". A "Checking N new courses" card while research runs.
5. **Chat** (desktop: side panel; phone: "Ask" button opening a Sheet): questions answered by the same provider
   with the student's key, knowing the student's courses and saved recommendations; web search allowed; sources
   shown; not stored server-side.
6. Footer and labels: "AI-suggested", never "official"; "check the certification's own page".

## Why
- The Certifications page is still sample data (`CERTIFICATIONS`, `PLANNED_COURSES` in `CertificationsPage.jsx`).
  Recommendations are the app's core promise.
- The user decided against a hand-written course to certification mapping: AI researches it per student.
- The user won't pay for students' AI use: each student brings a key; no key, no recommendations.

## What

### User-visible behavior (match the mockup)
- **No key:** the page shows the key-required card: heading "Get certification recommendations", 3 benefit lines,
  "Add Claude or ChatGPT key" (opens AI settings), "How do I get a key?" (links: Anthropic
  https://platform.claude.com/ and OpenAI https://platform.openai.com/), and "Requests are billed to your own account
  with the provider. Some providers need billing set up before a key works." Do NOT promise free credit.
- **AI settings sheet:** provider radio cards (Claude by Anthropic / ChatGPT by OpenAI, showing "Connected" for the
  active saved provider, "No key" otherwise); a password-type input to paste a key (never pre-filled); "Save" tests
  then saves; errors in plain words (see Error mapping); once saved, the input is replaced by "Saved key ending in
  ••XXXX" + Replace; "Remove key" (ConfirmSheet) deletes only the key. Saved research stays (it's the student's
  data) but isn't shown until a key is added again (decision 3). Privacy note text from the mockup.
- **With a key, first visit:** the page calls refresh; while courses are being researched a dashed "Checking N new
  courses" card shows; cards fill in as results arrive (poll every 4 s while anything is pending, stop when none).
- **Card details:** see Goal 4. Course rows: ✓ + "Spring 2027" for a planned course (its semester's name), ✓ +
  "Taken" for a taken course, ○ + "I've taken this" button for a related course the student has neither planned
  nor taken. "I've taken this" adds a taken course (immediately counted; triggers research for it if needed).
  Taken courses can be un-marked from the card (small "Undo"/"Not taken" action on a "Taken" row).
- **Failures:** a course whose research failed shows a small row in the "Checking" card area: "Couldn't look up
  CS 399: <friendly reason> · Try again". Key problems (invalid, billing, revoked) show a banner with a button to
  open AI settings.
- **Chat:** suggestion chips ("Which certification should I start with?", "What's on the <cert> exam?"); "Ask
  about this" on a card opens/focuses the chat with "Tell me about <cert> and how my courses prepare me for it."
  Each answer can show source chips. Note under the input: "Answers use your <Claude|ChatGPT> key. AI can be wrong;
  check the official exam page."

### Success Criteria
- [ ] Migration adds the 3 tables below with owner-only RLS; pgTAP proves another student can't read/write them.
- [ ] Backend: `POST/GET/DELETE /api/ai/key`, `POST /api/recommendations/refresh`, `GET /api/recommendations`,
      `POST /api/ai/chat` work with a Supabase access token; 401 without one.
- [ ] Keys: encrypted at rest (Fernet), never returned, never logged; `key_hint` = last 4 chars only.
- [ ] Both providers implemented behind one interface; provider errors mapped to friendly messages; tests mock
      providers (no network).
- [ ] Research results validated (schema + code checks + source URLs restricted to URLs the search actually
      returned); stored per student; each course researched once per student.
- [ ] Frontend: key-required state, AI settings sheet, cards, researching/failed states, chat (desktop + phone),
      "I've taken this", sample data removed. Lint 0 errors, Jest passes (new pure-logic tests), build passes.
- [ ] Backend venv rebuilt and `pytest` passes (existing meeting-parser tests + new tests).
- [ ] README (setup: backend env vars, running the backend), architecture.md, TASK.md updated.

## All Needed Context

### Documentation & References
```yaml
- docfile: CLAUDE.md                      # security + testing rules; never expose secrets; RLS on student tables
- docfile: .claude/features/ai-certifications.md   # the 13 settled decisions
- docfile: .claude/context/architecture.md         # add the new tables + backend API section
- docfile: .claude/context/TASK.md                 # track; Phase 4 items
- url: https://claude.ai/artifact/Q62gD6N9KCSVpmaawnfjfq   # mockup: desktop page, AI settings, phone key-required
  # NOTE: requirements.md referenced by CLAUDE.md does not exist. Don't look for it.

# --- Claude (Anthropic) - use the claude-api skill for anything not shown here ---
- skill: claude-api  (invoke it before writing provider code; Python files: python/claude-api/README.md, tool-use.md)
  facts verified 2026-12-02:
    - package `anthropic` (1.x is built on httpx2, not httpx: don't pass httpx objects to it)
    - client: `anthropic.AsyncAnthropic(api_key=<student key>, max_retries=1, timeout=120.0)`
    - default model: "claude-opus-5-5" (skill rule: use this unless the user names another). Thinking is always on
      for it (omit `thinking`; `{type:"disabled"}` is a 400). Effort default is "medium"; set
      `output_config={"effort": "medium"}` explicitly. No assistant prefill (400). Forced tool_choice any/tool = 400.
    - web search server tool: `{"type": "web_search_20260209", "name": "web_search", "max_uses": 5}`
      (results in `web_search_tool_result` blocks; `.content` is a LIST of `web_search_result` (url, title) on
      success or an error OBJECT, e.g. {"error_code": "max_uses_exceeded"}: branch on that). Text blocks may carry
      `citations`.
    - `stop_reason == "pause_turn"`: the server-side tool loop paused; re-send [user msg, assistant response.content]
      and call again (no extra "Continue" message). Cap continuations at 3.
    - structured output: `client.messages.parse(model=..., max_tokens=..., messages=[...], output_format=PydanticModel)`
      -> `response.parsed_output`. Structured outputs are INCOMPATIBLE WITH CITATIONS (400). So never combine
      web search and output_format in one request: TWO STEPS (research text with web search, then a separate
      extraction call with output_format and NO tools).
    - refusals: `stop_reason == "refusal"` (check before reading content). Skill default for claude-opus-5-5: opt in
      to server-side fallbacks on calls made through `client.beta.messages.create(..., betas=["server-side-fallback-2026-07-01"], fallbacks="default")`.
      Use that on the research (web search) call and the chat call. The extraction call uses `messages.parse`
      without fallbacks; treat its refusal as a failed research.
    - errors (typed, catch most specific first): `anthropic.AuthenticationError` (401), `PermissionDeniedError`
      (403), `NotFoundError` (404 model unavailable to the org), `RateLimitError` (429; a spend-cap 429 is not
      retryable), `APIStatusError` with `status_code == 402` (billing_error), `InternalServerError` (5xx),
      `APIConnectionError`, `APITimeoutError`. Never string-match messages.
    - cheapest valid key test: `messages.create(model, max_tokens=16, messages=[{"role":"user","content":"ping"}])`
      Ask the user before running any real call; tests must mock.
  url: https://platform.claude.com/docs/en/build-with-claude/handling-stop-reasons

# --- OpenAI (ChatGPT) - verified 2026-12-02 on developers.openai.com (old platform.openai.com URLs redirect) ---
- url: https://developers.openai.com/api/docs/guides/tools-web-search
  facts:
    - Responses API: `client.responses.create(model=..., tools=[{"type": "web_search"}], input=..., include=["web_search_call.action.sources"])`
      ("web_search_preview" is legacy: don't use). Options: `search_context_size` low|medium|high.
    - sources: `web_search_call` output items carry `action.sources` (with the include above); `message` items carry
      `content[0].annotations` of type `url_citation` (url, title, start_index, end_index). `response.output_text`
      for the text.
- url: https://developers.openai.com/api/docs/guides/structured-outputs
  facts:
    - `client.responses.parse(model=..., input=..., text_format=PydanticModel)` -> `response.output_parsed`
      (raw form: `text={"format": {"type": "json_schema", "name": ..., "schema": ..., "strict": True}}`)
    - strict schemas: every object `additionalProperties: false`; ALL fields required (optional = nullable type);
      root must be an object; no allOf/not/if-then.
    - refusal: a content item with `type == "refusal"`; incomplete: `response.status == "incomplete"`.
    - Combining web search + structured outputs in one request: NOT documented -> same two-step design as Claude.
- url: https://developers.openai.com/api/docs/models
  facts: flagship general model "gpt-6.2-astra" ("If you're not sure where to start, use GPT-6.2 Astra"); web search
    supported on gpt-6.2-astra / gpt-6.2-sol / gpt-6.1-terra / gpt-6-luna. Default OPENAI_MODEL=gpt-6.2-astra.
- url: https://developers.openai.com/api/docs/guides/error-codes
  facts: Python classes `openai.AuthenticationError`, `PermissionDeniedError`, `RateLimitError`, `BadRequestError`,
    `NotFoundError`, `InternalServerError`, `APIConnectionError`, `APITimeoutError`, base `openai.APIError`.
    Billing/quota come as 429 with `error.code` in {credit_balance_exhausted, organization_spend_limit_exceeded,
    project_spend_limit_exceeded, api_key_spend_limit_exceeded, organization_usage_limit_exceeded} (type may be
    `insufficient_quota`): read `e.code` on the RateLimitError (verify the attribute on the installed SDK) and map
    to "billing"; retrying won't help. 403 "Country, region, or territory not supported".

# --- Supabase auth for a custom backend (verified 2026-12-02) ---
- url: https://supabase.com/docs/guides/auth/jwts
  facts: tokens may be HS256 (legacy secret / shared secret) or ES256/RS256 (JWKS at
    `/auth/v1/.well-known/jwks.json`, empty if not asymmetric). The docs: for HS256 "we recommend always verifying a
    user access token directly with the Auth server": `GET {SUPABASE_URL}/auth/v1/user` with headers
    `apikey: <publishable/anon key>` and `Authorization: Bearer <JWT>` -> 200 = valid. `sub` = user id.
    The local CLI stack signs with HS256 (its status prints JWT_SECRET and an HS256 anon key); the cloud project's
    mode is unknown. DECISION: verify every request via GET /auth/v1/user (works for both), with an in-process cache
    keyed by sha256(token) for min(60 s, token exp) to keep it fast. No JWT secret in the backend.
- url: https://supabase.com/docs/guides/auth/signing-keys
- url: https://supabase.com/docs/guides/database/vault
  facts: `vault.create_secret(...)` etc. exist, but default grants on `vault.decrypted_secrets` are not documented,
    and the Vault README warns plain INSERTs into vault "get logged by default into the Supabase logs" unencrypted.
    DECISION: don't use Vault. Encrypt in the backend with Fernet (below) and store only ciphertext.

# --- Backend libs ---
- url: https://cryptography.io/en/latest/fernet/     # Fernet + MultiFernet (key rotation); `cryptography==50.0.2` is already pinned
- url: https://fastapi.tiangolo.com/tutorial/security/ and https://fastapi.tiangolo.com/tutorial/dependencies/
- url: https://fastapi.tiangolo.com/tutorial/background-tasks/
- url: https://fastapi.tiangolo.com/tutorial/cors/
- url: https://fastapi.tiangolo.com/tutorial/testing/   # TestClient (httpx 0.28 is installed) + app.dependency_overrides

# --- Repo files (read them) ---
- file: frontend/src/pages/CertificationsPage.jsx      # 155 lines, SAMPLE DATA to replace; reuse its card look
- file: frontend/src/features/certifications/certificationDisplay.js  # getProviderMonogram, getProviderTileClass, getReadiness
- file: frontend/tests/features/certifications/certificationDisplay.test.js
- file: frontend/src/services/authService.js           # getSession() -> { data: { session } }; session.access_token
- file: frontend/src/services/semesterService.js, plannedCourseService.js   # { data, error } service pattern, never throw
- file: frontend/src/hooks/useSemesters.js, usePlannedCourses.js           # hooks keyed by user + reload count
- file: frontend/src/features/schedule/courseModel.js  # formatCourseCode('CS480') -> 'CS 480', courseLabel
- file: frontend/src/components/ui/Sheet.jsx, ConfirmSheet.jsx, SegmentedControl.jsx, ProgressRing.jsx
- file: frontend/src/components/auth/FormAlert.jsx      # error/info alert
- file: frontend/src/pages/SchedulePage.jsx            # page-level state, sheets with `key` remount, pageError banner
- file: backend/main.py                                 # FastAPI app; only /health
- file: backend/app/services/meeting_parser.py + backend/tests/test_meeting_parser.py + backend/tests/conftest.py
- file: supabase/migrations/20261113061000_student_plans.sql   # owner-only RLS template
- file: supabase/tests/database/student_plans_rls.test.sql, semester_terms.test.sql  # pgTAP template
- file: frontend/tests/integration/plannedCourseService.test.js # opt-in local integration test template
```

### Current state (relevant)
```text
backend/
  main.py                 FastAPI(title="CertPath API") with GET /health only
  app/services/meeting_parser.py
  scripts/import_semo_courses.py
  tests/conftest.py, tests/test_meeting_parser.py
  requirements.txt        pinned (fastapi 0.162.5, pydantic 2.14.3, cryptography 50.0.2, httpx 0.28.1, PyJWT,
                          python-dotenv, supabase 2.34.1, pytest 9.2.0, uvicorn 0.54.0). No anthropic/openai yet.
  .venv/                  BROKEN: built on a Windows Store Python 3.13 that no longer exists
frontend/src/pages/CertificationsPage.jsx   sample data
supabase: courses(course_code, title, department): NO course descriptions
          planned_courses(user_id, semester_id, course_code 'CS480' no space, title, ...)
          semesters(name 'Fall 2026', season, year, ...)
```

### Desired files
```text
supabase/migrations/20261203090000_ai_certifications.sql      NEW  3 tables + RLS
supabase/tests/database/ai_certifications_rls.test.sql         NEW  pgTAP

backend/requirements.txt                                        MOD  + anthropic, openai (pinned after install)
backend/.env.example                                            NEW  backend env vars (no secrets)
backend/main.py                                                 MOD  CORS + routers
backend/app/core/__init__.py
backend/app/core/config.py              Settings from env (python-dotenv), fails fast when required vars missing
backend/app/core/auth.py                get_current_user dependency: verifies token via /auth/v1/user, TTL cache
backend/app/core/crypto.py              encrypt_key / decrypt_key / key_hint (Fernet / MultiFernet)
backend/app/core/db.py                  user_db(token): postgrest client acting AS the student (RLS applies)
backend/app/core/rate_limit.py          small in-memory per-user limiter (single process; documented)
backend/app/schemas/__init__.py
backend/app/schemas/ai.py               Pydantic request/response + research models
backend/app/services/ai/__init__.py
backend/app/services/ai/base.py         AIProvider protocol, AIError(kind, message), get_provider(name, key)
backend/app/services/ai/catalog.py      KNOWN_CERTIFICATIONS (slug -> name, issuer, level, field) + slugify
backend/app/services/ai/prompts.py      research + extraction + chat prompts (no personal data)
backend/app/services/ai/anthropic_provider.py
backend/app/services/ai/openai_provider.py
backend/app/services/ai/validation.py   clean_research(result, seen_urls, course) -> list[CertificationMatch]
backend/app/services/research_service.py   refresh (find unresearched courses, run in background), list results
backend/app/services/chat_service.py
backend/app/api/__init__.py
backend/app/api/ai_key.py               POST/GET/DELETE /api/ai/key
backend/app/api/recommendations.py      POST /api/recommendations/refresh, GET /api/recommendations
backend/app/api/chat.py                 POST /api/ai/chat
backend/tests/test_crypto.py, test_auth.py, test_validation.py, test_provider_errors.py,
              test_api_ai_key.py, test_api_recommendations.py, test_api_chat.py, fakes.py

frontend/.env.example                                          MOD  + VITE_API_URL
frontend/src/services/aiService.js      fetch wrapper to the backend with the session token; { data, error }
frontend/src/services/takenCourseService.js   taken_courses via Supabase (RLS)
frontend/src/hooks/useAiKey.js, useRecommendations.js (polling), useTakenCourses.js
frontend/src/features/certifications/buildCertificationCards.js   pure: results + planned + taken -> cards
frontend/src/features/certifications/aiErrors.js                  error kind -> friendly text
frontend/src/components/certifications/KeyRequired.jsx
frontend/src/components/certifications/AiSettingsSheet.jsx
frontend/src/components/certifications/CertificationCard.jsx
frontend/src/components/certifications/ResearchStatusCard.jsx
frontend/src/components/certifications/CertificationChat.jsx      panel + (phone) Sheet wrapper
frontend/src/pages/CertificationsPage.jsx                         REWRITE (no sample data)
frontend/tests/features/certifications/buildCertificationCards.test.js, aiErrors.test.js
```

### Known Gotchas & Quirks
```text
# CRITICAL: backend/.venv is broken (base Python missing). Rebuild it first (Task 0). Installed Pythons:
#   py -V:Astral/CPython3.14.7 (3.14.7)  <- use this; fallback py -V:3.11. Python 3.15 may lack wheels for pinned
#   pydantic_core/cryptography. Then: backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
# CRITICAL: never log, print, return or echo an API key. Not in exceptions (wrap provider errors in AIError with
#   your own message), not in FastAPI validation errors (the POST body model must use pydantic.SecretStr for the key so
#   reprs and 422 errors don't show it), not in analytics. key_hint = last 4 characters only.
# CRITICAL: the API key never goes back to the browser: no endpoint returns ciphertext or plaintext. GET /api/ai/key
#   returns { provider, keyHint, verifiedAt } only. The browser never reads ai_credentials directly (revoke
#   select on the ciphertext column from authenticated; see migration).
# CRITICAL: a student's key only for that student's own work: every DB read/write in a request uses the
#   STUDENT'S token (user_db(token)), so RLS limits it to their rows. No service-role key in the backend for
#   these features (CLAUDE.md).
# Encryption: Fernet key in env CERTPATH_KEY_ENCRYPTION_KEYS (comma-separated, newest first -> MultiFernet, for
#   rotation). Generate with: python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
#   Missing/invalid -> the app refuses to start (config error), never falls back to plaintext.
# Two-step AI calls (both providers): (1) research with web search -> free text + collected source URLs;
#   (2) extraction with structured output and NO tools -> validated Pydantic model. Anthropic: structured outputs
#   + citations = 400. OpenAI: combination not documented.
# Source URLs: keep only http(s) URLs that were actually returned by the web search in step 1 (web_search_result
#   urls / url_citation urls / action.sources). Drop anything else (hallucinated links). Max 5 per match.
# Certification naming drift: give the model the KNOWN_CERTIFICATIONS list (slug + name) and require `slug` to be one of
#   them when applicable; otherwise slug=null + name + issuer, and the backend makes the slug with slugify(issuer
#   + name). Cards group by slug. Starter list (computer fields only): comptia-a-plus, comptia-network-plus,
#   comptia-security-plus, comptia-cysa-plus, comptia-linux-plus, comptia-cloud-plus, comptia-data-plus,
#   cisco-ccna, cisco-cyberops-associate, aws-cloud-practitioner, aws-solutions-architect-associate,
#   microsoft-azure-fundamentals, microsoft-azure-administrator, google-cloud-digital-leader,
#   google-associate-cloud-engineer, isc2-cc, giac-gcfe, oracle-java-se-associate, python-institute-pcep.
#   Names/issuers only; no exam facts in code (the AI supplies the reasoning with sources).
# Course codes: planned_courses.course_code is 'CS480' (no space). Store and compare without spaces, uppercase;
#   accept the model's 'CS 480' and normalize with re: ^([A-Z]{2,4})\s?(\d{3})$. Drop related courses that don't
#   match. Display with formatCourseCode.
# Background research uses FastAPI BackgroundTasks in the same process. If the server restarts, rows stay
#   'pending': treat pending rows older than 10 minutes as failed (retryable) when listing/refreshing.
# The student's access token can expire (default 1 h) during a long background run: research at most
#   MAX_COURSES_PER_REFRESH = 8 courses per refresh, sequentially; the frontend calls refresh again later.
# Rate limit per user (in-memory, single process): refresh 6/min, chat 20/min, key save 5/min -> 429 with a
#   friendly message. Document that it resets on restart / doesn't span multiple workers.
# Never call real providers in tests: inject providers through a dependency (get_provider) and override it with
#   fakes; for provider unit tests construct SDK error objects or mock at the client method.
# anthropic 1.x uses httpx2 internally; tests that need an HTTP mock for /auth/v1/user use plain httpx (backend
#   code) - keep the two separate.
# CORS: allow only origins from env ALLOWED_ORIGINS (default http://localhost:5173); allow Authorization +
#   Content-Type headers; no credentials cookies needed (Bearer token).
# Frontend talks to the backend at import.meta.env.VITE_API_URL (default http://localhost:8000). Get the token
#   with getSession() each call (Supabase refreshes it). Never put the AI key in localStorage or any React state
#   beyond the input while typing; clear the input after save.
# Privacy: prompts include only course codes/titles (and the student's chat text, which they typed). Never names,
#   emails, user ids.
# Untrusted content: model output and web content are data. Render as text only (no dangerouslySetInnerHTML,
#   no markdown-to-HTML); links only http(s) with rel="noopener noreferrer" target="_blank".
# Cost: research = 2 calls per course; web search max_uses 5. Chat: web search max_uses 3, keep last 12 turns,
#   max_tokens 4000 for chat replies, 4000 for research text, 4000 for extraction.
# Jest: node environment; React Testing Library NOT installed: put logic in pure functions and test those.
# ESLint lints frontend/coverage (1 known warning): 0 errors is the bar. Tests import from '@jest/globals'
#   (and `import process from 'node:process'` if a test reads env).
# PowerShell 5.1 file edits mangle UTF-8 (seen 2026-12-02): edit files with the editor tools, not Get/Set-Content.
# User preference: stop the local Supabase stack (`npx supabase stop`) when done with it.
# Cloud DB: the user reviews and approves `npx supabase db push`. Don't push without asking.
```

## Implementation Blueprint

### Data model (migration `20261203090000_ai_certifications.sql`)
```sql
-- AI certification recommendations (PRP ai-certifications). All rows belong to one student; RLS: owner only.

-- The student's encrypted API key (one active provider). Ciphertext is written and read only by the backend
-- (acting as the student); the browser never selects it.
create table public.ai_credentials (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  provider text not null constraint ai_credentials_provider_valid check (provider in ('anthropic', 'openai')),
  key_ciphertext text not null constraint ai_credentials_ciphertext_length check (length(key_ciphertext) between 20 and 4000),
  key_hint text not null constraint ai_credentials_hint_format check (key_hint ~ '^.{4}$'),
  verified_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- One research run per student per course (each course researched once per student and provider).
create table public.course_research (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_code text not null constraint course_research_code_format check (course_code ~ '^[A-Z]{2,4}[0-9]{3}$'),
  course_title text not null constraint course_research_title_length check (length(btrim(course_title)) between 1 and 120),
  provider text not null constraint course_research_provider_valid check (provider in ('anthropic', 'openai')),
  model text not null,
  status text not null default 'pending' constraint course_research_status_valid check (status in ('pending', 'done', 'failed')),
  error_kind text,                                  -- AIError kind when failed (no provider text, no secrets)
  results jsonb not null default '[]'::jsonb,       -- validated list[CertificationMatch] (see schemas)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint course_research_user_code_key unique (user_id, course_code)
);

-- Courses the student marked "I've taken this" (earlier coursework).
create table public.taken_courses (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  course_code text not null constraint taken_courses_code_format check (course_code ~ '^[A-Z]{2,4}[0-9]{3}$'),
  title text not null constraint taken_courses_title_length check (length(btrim(title)) between 1 and 120),
  created_at timestamptz not null default now(),
  primary key (user_id, course_code)
);

-- RLS: enable on all three; grants to authenticated only (revoke from anon) like student_plans.sql.
-- Policies "Students <verb> their own ..." for select/insert/update/delete using/with check user_id = (select auth.uid()).
-- ai_credentials: the backend reads key_ciphertext with the STUDENT'S token, so the column can't be revoked from
--   `authenticated`. That's acceptable: the ciphertext is useless without the Fernet key held only by the backend.
--   The frontend never selects this table (GET /api/ai/key returns the hint). Say so in the migration comment.
-- No extra indexes: lookups are by primary key / (user_id, course_code) unique index.
```
Note: course_research is keyed (user_id, course_code), not by provider: switching provider does NOT re-research
existing courses (cheaper); "Refresh all" (optional button) deletes the student's rows to start over.

### Pydantic schemas (`app/schemas/ai.py`) - shared by both providers
```python
Level = Literal["entry", "intermediate", "advanced"]
Field = Literal["cybersecurity", "networking", "cloud", "it_support", "software", "data", "other_computing"]
Strength = Literal["core", "helpful"]

class RelatedCourse(BaseModel):          # model_config = ConfigDict(extra="forbid")  -> additionalProperties false
    code: str                            # "CY 410" or "CY410"; normalized later
    title: str

class CertificationMatch(BaseModel):     # extraction output item (all fields required; nullable = optional)
    slug: str | None                     # one of KNOWN_CERTIFICATIONS, else null
    name: str
    issuer: str
    level: Level
    field: Field
    strength: Strength
    reason: str                          # one sentence, <= 240 chars after cleanup
    other_related_courses: list[RelatedCourse]   # other SEMO courses that prepare for it (max 6 kept)
    source_urls: list[str]

class CourseResearch(BaseModel):
    matches: list[CertificationMatch]    # max 5 kept, computer fields only; [] when none
# NOTE: no min/max/length constraints in the schema (Claude strips them; OpenAI strict mode disallows some):
# enforce limits in validation.clean_research().

class SaveKeyRequest(BaseModel): provider: Literal["anthropic","openai"]; api_key: SecretStr
class KeyStatus(BaseModel): provider: str | None; key_hint: str | None; verified_at: datetime | None
class ChatTurn(BaseModel): role: Literal["user","assistant"]; content: str        # content <= 4000 chars
class ChatRequest(BaseModel): messages: list[ChatTurn]; focus_slug: str | None = None   # <= 24 turns
class ChatReply(BaseModel): reply: str; sources: list[Source]     # Source(url, title)
class ResearchRow(BaseModel): course_code, course_title, status, error_kind, results: list[StoredMatch], updated_at
# API responses use camelCase via alias_generator=to_camel (populate_by_name) so the frontend reads keyHint etc.
```

### Provider interface (`app/services/ai/base.py`)
```python
class AIErrorKind(StrEnum):
    INVALID_KEY = "invalid_key"        # 401
    NO_ACCESS = "no_access"            # 403 / 404 model not available to this key / region
    BILLING = "billing"                # Anthropic 402; OpenAI 429 with billing/quota code; Anthropic spend-cap 429
    RATE_LIMITED = "rate_limited"      # 429 otherwise
    REFUSED = "refused"                # stop_reason refusal / OpenAI refusal item
    UNAVAILABLE = "unavailable"        # 5xx, connection, timeout
    BAD_OUTPUT = "bad_output"          # parse/validation failed, max_tokens/incomplete
class AIError(Exception):
    def __init__(self, kind: AIErrorKind): ...   # message is fixed per kind; never includes provider text or key

class AIProvider(Protocol):
    name: str; model: str
    async def verify_key(self) -> None: ...                        # raises AIError
    async def research_course(self, code: str, title: str) -> ResearchOutcome: ...  # (CourseResearch, seen_urls)
    async def chat(self, system: str, turns: list[ChatTurn]) -> ChatReply: ...

def get_provider(name: str, api_key: str) -> AIProvider   # FastAPI dependency factory; tests override it
```

### Tasks (in order)

```yaml
Task 0 - Environment + tracking:
  - Rebuild the backend venv (it's broken):
      Remove-Item -Recurse -Force backend\.venv
      py -V:Astral/CPython3.14.7 -m venv backend\.venv        # fallback: py -V:3.11
      backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
      backend\.venv\Scripts\python.exe -m pytest backend\tests -q      # existing tests must pass before changes
  - Install the SDKs and pin them: pip install anthropic openai; add the exact installed versions to
    requirements.txt (pip freeze | Select-String '^(anthropic|openai|httpx2|jiter|distro|sniffio)==').
  - TASK.md: add "AI certification recommendations (PRP ai-certifications)" under Phase 4, in progress.

Task 1 - Migration + pgTAP:
  CREATE supabase/migrations/20261203090000_ai_certifications.sql (data model above; mirror student_plans.sql grants/policies).
  CREATE supabase/tests/database/ai_certifications_rls.test.sql: RLS enabled on all 3; A inserts own rows (lives);
    bad course_code / provider / status rejected (23514); duplicate (user, course) research rejected (23505);
    B sees none of A's rows (is_empty) and can't update/delete them (results_eq 0); anon can't select (42501);
    deleting the auth user cascades.
  RUN: npx supabase start; npx supabase migration up --local; npx supabase test db; (keep the stack for Task 6, then stop it)

Task 2 - Backend core:
  config.py: load backend/.env with python-dotenv; required: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY,
    CERTPATH_KEY_ENCRYPTION_KEYS; optional: ALLOWED_ORIGINS, ANTHROPIC_MODEL (claude-opus-5-5),
    OPENAI_MODEL (gpt-6.2-astra). Settings object via a cached function (tests override env).
  crypto.py: MultiFernet from the comma list; encrypt_key(str)->str; decrypt_key(str)->str (InvalidToken ->
    raise a ConfigError-ish error, never leak); key_hint(str)->last 4 chars (keys shorter than 12 rejected earlier).
  auth.py: dependency `get_current_user(authorization: str = Header(...)) -> CurrentUser(id, token)`:
    "Bearer <token>" required -> else 401; cache hit by sha256(token) -> user; miss -> httpx.AsyncClient GET
    {SUPABASE_URL}/auth/v1/user (apikey + Authorization headers, timeout 5 s) -> 200 -> user id from body["id"]; else
    401; network error -> 503. Cache entries expire after 60 s. Never log the token.
  db.py: `user_db(token)` -> postgrest client (from the `postgrest` package already installed with supabase) at
    f"{SUPABASE_URL}/rest/v1" with headers apikey=<publishable>, Authorization=Bearer <token>. All queries via it.
  rate_limit.py: `limit(user_id, bucket, per_minute)` -> raise HTTPException(429, detail={"kind":"too_many_requests"}).
  TESTS: test_crypto (round trip, rotation with two keys, tampered ciphertext fails, hint), test_auth (mock
    httpx with httpx.MockTransport: 200 -> user, 401 -> 401, missing header -> 401, cache avoids a 2nd call).

Task 3 - Providers + validation:
  catalog.py: KNOWN_CERTIFICATIONS dict (slug -> {name, issuer, level, field}) from the gotcha list; slugify().
  prompts.py:
    RESEARCH_PROMPT(code, title, known list) -> "Find the official description of the Southeast Missouri State
      University course <CODE> <Title>. Then find which professional IT / computer certifications it helps prepare
      for, using the certifications' official exam objectives. Only computer-related certifications (cybersecurity,
      networking, cloud, IT support, software, data). For each: why (one sentence, tied to topics in the course),
      how strongly (core = the course covers a major exam area; helpful = some of it), and other SEMO courses that
      also prepare for it. Prefer these known certifications when they apply: <slug: name list>. Cite sources."
    EXTRACTION_PROMPT(research_text, seen_urls) -> "Turn these research notes into the JSON schema. Use only facts in
      the notes. slug: one of <known slugs> or null. source_urls: only from this list: <urls>. At most 5 matches.
      Empty matches if nothing fits."
    CHAT_SYSTEM(courses, saved matches, focus) -> role + scope: certification guidance for this student only;
      be honest about uncertainty; say you're AI; point to official exam pages; no personal data beyond what's here.
  anthropic_provider.py (AsyncAnthropic(api_key=..., max_retries=1, timeout=120.0)):
    verify_key: messages.create(model, max_tokens=16, messages=[{"role":"user","content":"ping"}]).
    research_course:
      step 1: client.beta.messages.create(model, max_tokens=4000, betas=["server-side-fallback-2026-07-01"],
              fallbacks="default", output_config={"effort":"medium"},
              tools=[{"type":"web_search_20260209","name":"web_search","max_uses":5}], messages=[user prompt]);
              loop while stop_reason == "pause_turn" (max 3): messages=[user, {"role":"assistant","content":resp.content}].
              stop_reason == "refusal" -> AIError(REFUSED). Collect text from text blocks; collect URLs from
              web_search_tool_result blocks whose .content is a list (each .url) and from text-block citations (.url).
      step 2: client.messages.parse(model, max_tokens=4000, output_format=CourseResearch, output_config={"effort":"low"},
              messages=[extraction prompt]) -> parsed_output; refusal / max_tokens / None -> AIError(BAD_OUTPUT or REFUSED).
    chat: beta.messages.create(... fallbacks="default", tools=[web_search max_uses 3], system=..., messages=turns),
          same pause_turn loop; reply = joined text blocks; sources = cited/search URLs (dedupe, max 6).
    error mapping (most specific first): AuthenticationError->INVALID_KEY; PermissionDeniedError, NotFoundError->NO_ACCESS;
      RateLimitError->RATE_LIMITED (BILLING if the 429 is a spend cap: check `e.body`/error type via the SDK's typed
      fields, not message text; if not determinable, RATE_LIMITED); APIStatusError with status_code 402->BILLING;
      InternalServerError, APIConnectionError, APITimeoutError->UNAVAILABLE; pydantic ValidationError->BAD_OUTPUT.
  openai_provider.py (AsyncOpenAI(api_key=..., max_retries=1, timeout=120.0)):
    verify_key: responses.create(model, input="ping", max_output_tokens=16)  # check min allowed value in SDK docs
    research step 1: responses.create(model, tools=[{"type":"web_search","search_context_size":"medium"}],
      include=["web_search_call.action.sources"], input=prompt, max_output_tokens=4000); text = output_text;
      URLs from web_search_call.action.sources and message annotations of type url_citation.
    step 2: responses.parse(model, input=extraction prompt, text_format=CourseResearch) -> output_parsed;
      refusal item / status incomplete -> AIError.
    chat: responses.create(model, tools=[web_search], instructions=system, input=turns as [{"role":..,"content":..}]).
    error mapping: AuthenticationError->INVALID_KEY; PermissionDeniedError, NotFoundError->NO_ACCESS;
      RateLimitError with getattr(e, "code", None) in BILLING_CODES or type insufficient_quota -> BILLING, else
      RATE_LIMITED; InternalServerError/APIConnectionError/APITimeoutError->UNAVAILABLE.
  validation.py clean_research(research, seen_urls) -> list[StoredMatch]:
    keep <= 5 matches; field must be a computer field; slug -> known slug if valid else slugify(issuer+name)
    (store `known: bool`); name/issuer trimmed (<= 80); reason one line <= 240 chars; strength/level as given;
    other_related_courses normalized ^([A-Z]{2,4})\s?(\d{3})$ -> 'CY410', dedupe, max 6, exclude the course itself;
    source_urls: http(s) only AND in seen_urls, max 5; a match left with no sources is kept with sources [].
  TESTS: test_validation (expected / hallucinated URL dropped / bad course codes dropped / unknown slug slugified /
    >5 matches trimmed / non-computer field dropped); test_provider_errors (each SDK error -> AIErrorKind, using
    SDK error classes constructed with a fake httpx2 response or by patching the client method to raise).

Task 4 - API + services:
  research_service.py:
    course_inputs(db): distinct codes from planned_courses (code, title) ∪ taken_courses (code, title).
    refresh(user, provider_factory, background_tasks):
      rows = existing course_research for user; stale pending (> 10 min) -> treat as failed.
      todo = inputs whose code has no row, or a failed row when retry requested; take first MAX 8.
      insert pending rows (status pending, provider, model) -> return {queued: [...codes]}.
      background: for each todo sequentially: provider.research_course -> clean_research -> update row done/results;
        AIError -> update row failed + error_kind (INVALID_KEY/BILLING/NO_ACCESS: stop the loop and mark the rest failed
        with the same kind).
    list(user): all rows (camelCase) + derived {pending: n}.
  chat_service.py: build CHAT_SYSTEM from planned + taken courses and done research (names/slugs/reasons only);
    trim to last 12 turns; provider.chat.
  api/ai_key.py:
    POST /api/ai/key  body SaveKeyRequest -> limit 5/min -> len 12..400, no whitespace -> provider.verify_key()
      (AIError -> 400 {"kind": ...}) -> encrypt -> upsert ai_credentials (user's db) -> KeyStatus.
    GET  /api/ai/key -> KeyStatus (no ciphertext).   DELETE /api/ai/key -> delete row -> 204.
  api/recommendations.py: POST /api/recommendations/refresh (needs a saved key, else 409 {"kind":"no_key"}; decrypt;
    provider; refresh); GET /api/recommendations (rows; also 409 no_key without a saved key, per decision 3, so the UI
    shows the key-required state).
  api/chat.py: POST /api/ai/chat -> limit 20/min -> needs key (409 no_key) -> ChatReply; AIError -> 502 {"kind":...}
    (400 for INVALID_KEY/BILLING/NO_ACCESS so the UI can point to settings).
  main.py: CORSMiddleware(allow_origins=settings.allowed_origins, allow_methods=["GET","POST","DELETE"],
    allow_headers=["Authorization","Content-Type"]); include routers; keep /health.
  Error body shape everywhere: {"detail": {"kind": "<kind>"}} (frontend maps kind -> text). No provider messages.
  TESTS (TestClient + dependency_overrides for get_current_user, user_db (fake in-memory), get_provider (fakes.py)):
    test_api_ai_key: save ok -> hint only, response never contains the key; invalid key -> 400 invalid_key and
      nothing stored; missing auth -> 401; GET after DELETE -> provider null.
    test_api_recommendations: no key -> 409; refresh queues only unresearched courses; background run stores
      cleaned results; INVALID_KEY stops the batch; stale pending re-queued.
    test_api_chat: no key -> 409; reply + sources; turns trimmed to 12; personal data not in the system prompt
      (assert no email/user id substring).

Task 5 - Frontend:
  .env.example: VITE_API_URL=http://localhost:8000
  services/aiService.js: request(path, {method, body}) -> getSession() token -> fetch(`${API_URL}${path}`, headers
    Authorization Bearer, Content-Type json) -> { data, error } where error = { kind, status } (network -> kind
    "network"); never throws; never logs bodies. Functions: getKeyStatus, saveKey(provider, apiKey), removeKey,
    refreshRecommendations(retryFailed), listRecommendations, sendChat(messages, focusSlug).
  services/takenCourseService.js: list/add/remove taken_courses via supabase (RLS), mapping CS480 <-> 'CS 480' display.
  features/certifications/aiErrors.js: kind -> text: invalid_key "That key didn't work. Check it was copied in full,
    or create a new one."; billing "Your provider account needs billing or credit before this key can be used.";
    no_access "This key can't use the model CertPath needs. Check your provider account."; rate_limited /
    too_many_requests "Too many requests. Try again in a minute."; refused "The AI declined this request.";
    unavailable/network "Can't reach the AI right now. Try again."; bad_output "The AI's answer couldn't be read.
    Try again."; no_key (handled as the key-required state).
  features/certifications/buildCertificationCards.js (PURE, tested):
    input: research rows (done), plannedCourses [{courseCode, title, semester}], semesters [{id,name}], taken
    [{courseCode,title}] -> cards sorted by (strength core first, then covered/total desc, then name):
      { slug, name, issuer, level, field, strength (strongest across courses), reasons (dedupe, first 2),
        sources (dedupe by url, max 5), courses: [{code, title, status: 'planned'|'taken'|'not_yet',
        semesterName?}], covered, total }
    covered = related courses planned or taken; related = the researched courses mapping to the cert ∪ their
    other_related_courses; a course both planned and taken counts once and displays as 'taken'.
    Only researched courses the student still has (planned or taken) contribute; certs with covered 0 are dropped.
  hooks: useAiKey (status/save/remove), useRecommendations (list; refresh on mount when a key exists; poll every 4 s
    while pending > 0; stop on unmount), useTakenCourses.
  components (Tailwind, existing tokens: bg-surface, rounded-card, text-ink, text-ink-muted, accent, Sheet,
    ConfirmSheet, FormAlert, ProgressRing; inline SVG icons via lucide-react as elsewhere):
    KeyRequired.jsx (mockup phone), AiSettingsSheet.jsx (mockup settings; input type=password, autocomplete=off,
    spellCheck=false; cleared after save; Save disabled while testing; shows hint + Replace once saved),
    CertificationCard.jsx (mockup card; reuse getProviderMonogram/getProviderTileClass by issuer), 
    ResearchStatusCard.jsx ("Checking N new courses" + failed rows with Try again),
    CertificationChat.jsx (panel on lg+, Sheet on phones via an "Ask" floating button; messages in local state;
    chips; source chips as links; renders text only).
  pages/CertificationsPage.jsx: REWRITE: loading skeleton -> key status -> no key: KeyRequired | key: header (title,
    "Suggested from N courses: X on your calendar and Y you've already taken", "AI settings" chip "Claude · your key")
    + cards grid + chat; empty (no courses) -> "Add classes to your schedule to get recommendations" with a link to
    Schedule; errors via FormAlert. Delete the sample arrays; keep certificationDisplay helpers that are still used
    (remove getReadiness + its test only if nothing uses it anymore).
  TESTS: buildCertificationCards.test.js (expected grouping/progress, edge: same cert from two courses merged,
    taken+planned counted once, unknown courses ignored, no results -> []; failure: malformed rows ignored),
    aiErrors.test.js.

Task 6 - Integration + docs:
  - A backend opt-in integration test (backend/tests/test_local_db_keys.py, runs only with CERTPATH_LOCAL_DB_TEST=1) that saves a key row through user_db against the local stack with a fake provider and
    checks: the stored value isn't the plaintext key; another user's token can't read it. (Mirror the env-gated style
    of plannedCourseService.test.js; skip unless the env var is set.)
  - README: backend setup (venv, .env from backend/.env.example, generating the Fernet key, running uvicorn),
    VITE_API_URL, "bring your own key" explanation, what's sent to providers.
  - architecture.md: new tables + backend API + key handling.
  - TASK.md: mark done only after all gates; Discovered During Work: rate limiter is per-process; background tasks
    die on restart (pending > 10 min retried); cloud migration push pending user approval.
  - npx supabase stop.
```

### Error handling summary
- Backend never returns provider messages; only `{"detail": {"kind": ...}}` with the AIErrorKind / no_key /
  too_many_requests / unauthorized. Logs: kind + user id hash + provider + model only.
- Research failures are per course (row status failed + error_kind); key-level failures stop the batch.
- Frontend maps kinds to text (aiErrors.js); key-level kinds show "Open AI settings".

## Validation Loop

### Level 0: environment
```powershell
py -V:Astral/CPython3.14.7 -m venv backend\.venv     # after removing the broken one
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
backend\.venv\Scripts\python.exe -m pytest backend\tests -q
```

### Level 1: syntax & style
```powershell
cd frontend; npm run lint; cd ..                       # 0 errors (1 known warning in coverage/)
backend\.venv\Scripts\python.exe -m compileall -q backend\app backend\main.py
```

### Level 2: unit tests
```powershell
backend\.venv\Scripts\python.exe -m pytest backend\tests -v
cd frontend; npm test; cd ..
```

### Level 2b: database
```powershell
npx supabase start
npx supabase migration up --local
npx supabase test db
```

### Level 3: build + manual (local stack only; ask the user before any real provider call - it bills their key)
```powershell
cd frontend; npm run build; cd ..
# backend\.env from backend\.env.example with the LOCAL URL + publishable key (npx supabase status -o env) + a Fernet key
cd backend; .venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
Invoke-RestMethod http://127.0.0.1:8000/health
Invoke-WebRequest http://127.0.0.1:8000/api/ai/key -Method Get   # expect 401 without a token
# frontend: run Vite with VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY pointed at the LOCAL stack via process
# env (don't edit .env.local), e.g. a dev server on port 5180 like earlier sessions.
```
Manual checklist (a real key is needed for the AI steps; use one only with the user's OK, since it bills them):
no key -> key-required; save wrong key -> friendly error, nothing stored; save valid key -> hint shown; cards
appear after research; "I've taken this" updates progress; chat answers with sources; Remove key -> key-required;
second user can't see the first user's results (pgTAP covers this too); no key or token visible in the browser
network responses or the backend console.

## Final validation Checklist
- [ ] pytest all pass; Jest all pass; lint 0 errors; build ok; pgTAP all pass
- [ ] grep the backend for print( / logging of request bodies: none; SecretStr used for api_key
- [ ] No endpoint returns ciphertext or key; GET /api/ai/key shows the hint only
- [ ] Sample data removed from CertificationsPage.jsx
- [ ] Docs + TASK.md updated; local stack stopped; cloud push left for the user's approval

---

## Anti-Patterns to Avoid
- ❌ Web search and structured output in one request (Claude: 400 with citations).
- ❌ Using the service-role key, Supabase Vault, or a shared/global AI key.
- ❌ Reusing one student's results or key for another student.
- ❌ Returning or logging keys, ciphertext, provider error text or tokens.
- ❌ Calling real providers in tests, or with the user's key without asking.
- ❌ Rendering model output as HTML; trusting model-supplied URLs not seen in search results.
- ❌ Hard-coding exam facts or presenting suggestions as official.
- ❌ Adding a frontend AI SDK; all AI calls go through the backend.

## Confidence
6.5/10 for one-pass success. It's the project's first real backend feature (auth, encryption, background jobs,
two providers) on top of a large frontend change. Main risks: SDK details that changed recently (verify each call
against the claude-api skill and the OpenAI docs above), structured-output schema quirks per provider, and the
background job + token-expiry interplay. Splitting execution into the phases above, with the gates after each, is
strongly recommended.

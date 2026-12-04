name: "AI Certifications 1/5: Backend foundation"
description: |
  First of five PRPs splitting `ai-certifications.md` (the MASTER PRP: read its "All Needed Context", "Known
  Gotchas" and "Data model" sections; they apply here). This one makes the FastAPI backend usable: a working venv,
  configuration, Supabase-token auth on protected routes, CORS, a rate limiter, test scaffolding, and a frontend
  client that calls the backend with the student's token. No AI, no new tables.

## Goal
- `backend/.venv` rebuilt and the existing pytest suite passing.
- `GET /api/me` (protected) returns `{"userId": "<uuid>"}` for a valid Supabase access token, 401 otherwise.
- CORS allows the Vite dev origin. A per-user in-memory rate limiter exists (used by later PRPs).
- `frontend/src/services/apiClient.js` calls the backend with `Authorization: Bearer <session token>` and returns
  `{ data, error }` (never throws).

## Out of scope
AI providers, API keys, encryption, new database tables, any UI change.

## Context
- MASTER PRP sections: "Supabase auth for a custom backend" (verify via `GET {SUPABASE_URL}/auth/v1/user`,
  60 s cache by sha256(token)), "Known Gotchas" (venv, CORS, logging, PowerShell UTF-8).
- Files: `backend/main.py` (only /health), `backend/requirements.txt` (pinned; httpx 0.28.1, python-dotenv,
  fastapi 0.162.5, pydantic 2.14.3), `backend/tests/conftest.py` (adds backend/ to sys.path),
  `frontend/src/services/authService.js` (`getSession()` -> `{ data: { session } }`), `semesterService.js`
  (`{ data, error }` pattern), `frontend/.env.example`, root `.env.example`.
- FastAPI docs: dependencies, CORS, testing (TestClient + `app.dependency_overrides`).

## Tasks
```yaml
Task 1 - venv:
  Remove-Item -Recurse -Force backend\.venv
  py -V:Astral/CPython3.14.7 -m venv backend\.venv        # fallback: py -V:3.11
  backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
  backend\.venv\Scripts\python.exe -m pytest backend\tests -q   # must pass before any change
Task 2 - backend/app/core/config.py:
  dataclass Settings from env (python-dotenv loads backend/.env): SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY (required),
  ALLOWED_ORIGINS (default "http://localhost:5173"). get_settings() cached; missing required -> clear error naming
  the variable (never print values). Create backend/.env.example (no real values) and add backend/.env to
  .gitignore if not already ignored (check first).
Task 3 - backend/app/core/auth.py:
  CurrentUser(id: str, token: str). Dependency get_current_user(authorization: str | None = Header(None)):
  missing / not "Bearer x" -> 401 {"detail":{"kind":"unauthorized"}}; cache hit -> user; else httpx.AsyncClient
  GET {SUPABASE_URL}/auth/v1/user, headers apikey + Authorization, timeout 5 s: 200 -> CurrentUser(body["id"]);
  401/403 -> 401; other / network error -> 503 {"kind":"auth_unavailable"}. Cache 60 s, max 1000 entries. Never log
  the token. Make the HTTP client injectable for tests.
Task 4 - backend/app/core/rate_limit.py:
  RateLimiter.check(user_id, bucket, per_minute) -> raises HTTPException(429, {"kind":"too_many_requests"});
  sliding window in memory; note in docstring: per process, resets on restart.
Task 5 - backend/app/api/me.py + main.py:
  router GET /api/me -> {"userId": user.id}. main.py: CORSMiddleware(allow_origins=settings list,
  allow_methods=["GET","POST","DELETE"], allow_headers=["Authorization","Content-Type"]); include router; keep /health.
Task 6 - frontend:
  .env.example: VITE_API_URL=http://localhost:8000. src/services/apiClient.js: apiRequest(path, { method, body })
  -> token from getSession(); no session -> { data:null, error:{ kind:'unauthorized' } }; fetch; JSON; non-2xx ->
  error { kind: body.detail.kind ?? 'http_error', status }; network -> { kind:'network' }. Export getMe().
Task 7 - tests:
  backend/tests/test_auth.py (httpx.MockTransport): valid -> user; 401 -> 401; missing header -> 401; cached (one
  upstream call for two requests); upstream 500 -> 503. test_rate_limit.py: allows N, blocks N+1, resets after the
  window (inject a clock). test_api_me.py: TestClient with dependency override -> 200 body; without -> 401.
  frontend/tests/services/apiClient.test.js: `jest.mock('../../src/services/authService', () => ({ getSession: ... }))`
  (babel-jest hoists it, as in tests/integration/plannedCourseService.test.js, so supabaseClient's import.meta.env
  is never loaded) + a mocked global fetch; cases: ok / http error with kind / network failure / no session.
Task 8 - docs: README "Running the backend" (venv, backend/.env, uvicorn command); TASK.md entry.
```

## Validation
```powershell
backend\.venv\Scripts\python.exe -m pytest backend\tests -v
backend\.venv\Scripts\python.exe -m compileall -q backend\app backend\main.py
cd frontend; npm run lint; npm test; npm run build; cd ..
# Manual (local stack; stop it afterwards): npx supabase start; backend\.env with the LOCAL URL + publishable key;
# cd backend; .venv\Scripts\python.exe -m uvicorn main:app --port 8000
# Invoke-WebRequest http://127.0.0.1:8000/api/me -> 401; with a real local session token -> 200 + userId
```

## Done when
All gates pass; /api/me works with a local token; nothing logs tokens; docs + TASK.md updated; local stack stopped.

## Confidence: 9/10

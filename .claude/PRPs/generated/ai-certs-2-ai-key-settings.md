name: "AI Certifications 2/5: AI key settings (bring your own Claude / ChatGPT key)"
description: |
  Second of five PRPs from `ai-certifications.md` (MASTER: read "All Needed Context", "Known Gotchas", "Data
  model", "Pydantic schemas", "Provider interface"). Requires PRP 1 (backend foundation) done.
  Students add, test, replace and remove their own API key; the Certifications page shows the "key required" state
  when there's no key. Keys are encrypted at rest and never returned.

## Goal
- Table `public.ai_credentials` (MASTER data model) with owner-only RLS + pgTAP.
- Backend: `app/core/crypto.py` (Fernet/MultiFernet from CERTPATH_KEY_ENCRYPTION_KEYS), `app/core/db.py`
  (`user_db(token)` postgrest client acting as the student), `app/services/ai/base.py` (AIErrorKind, AIError,
  AIProvider protocol with ONLY `verify_key` for now, `get_provider` dependency), `anthropic_provider.py` and
  `openai_provider.py` with `verify_key` + error mapping only, `api/ai_key.py`:
  POST /api/ai/key {provider, apiKey(SecretStr)} -> rate limit 5/min -> length 12..400, no whitespace ->
  verify_key -> encrypt -> upsert -> {provider, keyHint, verifiedAt}; GET /api/ai/key -> same shape (nulls when
  none); DELETE /api/ai/key -> 204.
- Frontend (mockup "AI settings" + "Phone: key required", https://claude.ai/artifact/Q62gD6N9KCSVpmaawnfjfq):
  `services/aiService.js` (getKeyStatus/saveKey/removeKey on top of apiClient), `hooks/useAiKey.js`,
  `features/certifications/aiErrors.js` (kind -> text, MASTER Task 5 list), `components/certifications/
  AiSettingsSheet.jsx`, `KeyRequired.jsx`. CertificationsPage: when no key -> KeyRequired (sample cards stay below
  ONLY when a key exists, until PRP 4 replaces them); an "AI settings" chip in the header opens the sheet.

## Out of scope
Research, cards from real data, taken courses, chat.

## Key rules (from the decisions; non-negotiable)
- Key never returned to the browser after saving; never logged; SecretStr in the request model; input cleared after
  save; never stored in localStorage or kept in React state after submit.
- Provider errors -> AIErrorKind only (no provider text in responses). Anthropic: AuthenticationError->invalid_key,
  PermissionDeniedError/NotFoundError->no_access, status 402->billing, RateLimitError->rate_limited,
  5xx/connection/timeout->unavailable. OpenAI: same, plus RateLimitError whose `code` is a billing code
  (credit_balance_exhausted, *_spend_limit_exceeded, organization_usage_limit_exceeded) or type insufficient_quota
  -> billing (verify the attribute name on the installed openai SDK).
- verify_key = the smallest real request (Claude: messages.create max_tokens 16, "ping"; OpenAI:
  responses.create input "ping" with the smallest allowed max_output_tokens). Tests NEVER call real providers.
- Install and pin `anthropic` and `openai` (exact versions) in backend/requirements.txt. Read the claude-api skill
  before writing the Anthropic code.
- "How do I get a key?" links: https://platform.claude.com/ and https://platform.openai.com/ . Never promise free
  credit; say some providers need billing set up first.

## Tasks
```yaml
Task 1: migration supabase/migrations/<timestamp>_ai_credentials.sql (ai_credentials only, from MASTER data model,
  with the comment about ciphertext) + supabase/tests/database/ai_credentials_rls.test.sql (RLS on; A writes own row;
  provider/hint checks 23514; B can't read/update/delete A's row; anon 42501; cascade on user delete).
Task 2: crypto.py + config additions (CERTPATH_KEY_ENCRYPTION_KEYS required; startup fails if invalid) + .env.example
  + README "generate a Fernet key" line. Tests: round trip, rotation (old key still decrypts), tampered -> error, hint.
Task 3: db.py user_db(token) using the `postgrest` package (already installed via supabase) with apikey +
  Authorization headers; a small repository module `app/services/ai_key_store.py` (get/upsert/delete for the user).
Task 4: base.py + providers (verify_key + map_error) + tests (construct SDK exceptions or patch the client method;
  one test per kind per provider).
Task 5: api/ai_key.py + include router. Tests with TestClient + overrides (get_current_user, store fake,
  get_provider fake): save ok returns hint only and the response/body logs never contain the key; invalid key ->
  400 {"detail":{"kind":"invalid_key"}} and nothing stored; GET/DELETE; 401 without auth; 429 after 5 saves.
Task 6: frontend services/hooks/components + page wiring; Jest tests for aiErrors.js (every kind + unknown).
Task 7: README (bring-your-own-key section), architecture.md (ai_credentials + key flow), TASK.md.
```

## Validation
```powershell
backend\.venv\Scripts\python.exe -m pytest backend\tests -v
cd frontend; npm run lint; npm test; npm run build; cd ..
npx supabase start; npx supabase migration up --local; npx supabase test db
# Manual, local stack: no key -> KeyRequired; wrong key -> friendly error, nothing saved (check the table);
# a REAL key only with the user's OK (it bills them) -> hint shown; Remove -> KeyRequired. Check the browser network
# tab and backend console: the key appears only in the one POST request body. Then: npx supabase stop
```

## Done when
All gates pass; manual checks done (or the real-key step explicitly skipped with the user's OK); docs updated;
local stack stopped; the new migration is NOT pushed to the cloud without the user's approval.

## Confidence: 8.5/10

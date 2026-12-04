## FEATURE:

AI certification recommendations from a student's courses, using the student's OWN Claude or ChatGPT API key:
recommendation cards that appear automatically, an "I've taken this" input for earlier coursework, and a chat
to ask about certifications. Replaces the sample data on the Certifications page.

Mockup (agreed with the user, 2026-12-02): https://claude.ai/artifact/Q62gD6N9KCSVpmaawnfjfq
- "Certifications page (desktop)": cards + chat panel
- "AI settings": provider choice + saved key (masked) + privacy note
- "Phone: key required": what a student without a key sees

### Decisions already made (do not reopen)

1. **Scope: computer-based certifications only** (computer science, cybersecurity, networking, cloud). Business
   and other fields come later, so keep the data model open to more fields.
2. **Which courses count:** every course on the student's calendar (any semester, planned or not; completion
   doesn't matter) plus courses they mark "I've taken this". No "completed" status work in this feature.
3. **Bring your own key, required:** a student must add their own API key to use recommendations or chat. No key
   means no recommendations and no chat, only the "Get certification recommendations" screen with a button to add a
   key. CertPath never provides a key.
4. **Providers:** Claude (Anthropic) and ChatGPT (OpenAI). The student picks one in AI settings.
5. **No sharing between students:** a student's key only researches that student's own courses. Results are
   saved per student and never shown to, or reused for, another student.
6. **Key storage: encrypted on the server, tied to the account** (not browser-only). Decrypted only by the
   backend at the moment of a request; never returned to the browser after saving (UI shows "Saved key ending in
   ••7Q2" with Replace and Remove); never logged; deleted on Remove and on account deletion. Checked with a small
   test request when saved.
7. **How recommendations are made:** for each of the student's courses not yet researched for them, the backend
   asks the chosen model, with web search, which certifications the course prepares for, based on the
   certifications' official exam objectives and the course's description. It returns structured data: certification
   name, provider, level, field, match strength (core / helpful), a one-line reason, and source URLs. Saved per
   student; each course is researched once per student (re-research only when asked).
8. **Cards** are computed from the saved results: one card per certification, with progress ("3 of 4 related
   courses"), the related courses with status (on your plan + semester, taken, or not yet with an "I've taken this"
   button), the reason, "AI-suggested · N sources", and "Ask about this" (opens the chat about that certification).
9. **Earlier coursework** = the "I've taken this" button on a card's course rows, saved per student. (A paste-a-list
   option was discussed; optional, not required for this feature.)
10. **Chat:** asks the same provider with the student's key; it knows the student's courses and saved
    recommendations. Answers say they're AI-generated and link sources where it searched.
11. **Labelling:** everything is marked "AI-suggested", never "official requirement" (CLAUDE.md: don't present
    invented data as official). The page footer says to check the certification's own page.
12. **Privacy:** only course codes, titles and (if available) course descriptions go to the AI provider, never the
    student's name, email or other personal details.
13. **Don't promise free credit:** the key help text links to each provider's own "get a key" page and says some
    providers need billing set up first.

## EXAMPLES:

No `.claude/examples/` files cover this. Existing code to follow:

- `frontend/src/pages/CertificationsPage.jsx`: current page with SAMPLE DATA (`CERTIFICATIONS`, `PLANNED_COURSES`)
  to replace; `features/certifications/certificationDisplay.js` (provider monogram/tile colours, readiness) and
  `components/ui/ProgressRing.jsx` to reuse.
- `frontend/src/services/*.js` + `frontend/src/hooks/*.js`: `{ data, error }` service pattern and hooks keyed by
  user (see `semesterService.js`, `useSemesters.js`, `usePlannedCourses.js`).
- `frontend/src/components/ui/Sheet.jsx`, `ConfirmSheet.jsx`, `SegmentedControl.jsx`: sheets and pickers (AI
  settings is a Sheet).
- `frontend/src/features/schedule/planErrors.js`: friendly error mapping pattern.
- `backend/main.py`: FastAPI app with only `/health` so far. No auth yet: this feature adds verifying the Supabase
  access token (PyJWT is installed) on protected endpoints.
- `backend/app/services/meeting_parser.py` + `backend/tests/`: backend service + pytest patterns.
- `supabase/migrations/20261113061000_student_plans.sql` and `supabase/tests/database/*.test.sql`: owner-only RLS
  and pgTAP patterns for new student-owned tables.
- `frontend/tests/integration/plannedCourseService.test.js`: opt-in integration test against the local stack.

## DOCUMENTATION:

- Claude API (Messages, web search tool, structured outputs, refusals/fallbacks): use the `claude-api` skill and
  https://platform.claude.com/docs (model `claude-opus-5-5`, Python SDK `anthropic`, web search tool type
  `web_search_20260209`).
- OpenAI API: current official docs for the Responses API, its web search tool and structured outputs
  (https://platform.openai.com/docs). Verify everything against the live docs; don't write it from memory.
- Supabase Vault (encrypted secrets): https://supabase.com/docs/guides/database/vault
- Supabase Auth JWT verification for a custom backend: https://supabase.com/docs/guides/auth/jwts
- FastAPI security / dependencies: https://fastapi.tiangolo.com/tutorial/security/
- Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security

## OTHER CONSIDERATIONS:

- **Security (CLAUDE.md):** keys never reach frontend code after saving, never appear in logs, errors or
  analytics; backend endpoints verify the Supabase JWT and act only for that user; don't use the service role to
  bypass RLS for ordinary student operations (read a student's own key through a function scoped to `auth.uid()`
  or an equivalent least-privilege path). Rate-limit AI endpoints per user.
- **Cost and speed:** a research call with web search can take tens of seconds. Run it as a background job per
  course with a "Checking N new courses" card (mockup), not on page load. Cap web searches per course.
- **Provider differences:** keep one backend interface (`research_course`, `chat`) with Claude and OpenAI
  implementations that return the same validated Pydantic shape, so cards look the same either way. Map each
  provider's errors (invalid key, no credit/billing, rate limit, refusal) to friendly messages.
- **Untrusted output:** model output and fetched web content are data. Validate the structured result; reject
  unknown fields; never render returned HTML; only allow http(s) source URLs.
- **Course descriptions:** the scraped catalog has titles but maybe not descriptions; the model can search for the
  SEMO course description itself. Only Spring 2027 sections for CS, CY, BA and CH are in the catalog; manual
  classes count too (by code + title).
- **Changing courses:** when a course is removed from the calendar and not marked taken, its certifications drop
  out of the cards (results stay saved, so re-adding it costs nothing).
- **Tests:** pytest for the backend (provider calls mocked at the HTTP boundary, plus validation and error
  mapping); Jest for card-building logic (grouping, progress, statuses); pgTAP for RLS on the new tables and the key
  storage; the opt-in local integration test pattern for the save/read-key path. Never call real providers in the
  normal test run.
- **Cloud database:** new migrations must be reviewed by the user and pushed with their approval
  (`npx supabase db push`), like the semester migration. Stop the local Supabase stack after use (user preference).
- Frontend stays JavaScript/JSX; backend Python with type hints and Pydantic.

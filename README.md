# CertPath

[![CI](https://github.com/Hboahen42/certpath/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Hboahen42/certpath/actions/workflows/ci.yml)

Student course planning and certification recommendations: build semester schedules, view classes in a
weekly calendar, catch time conflicts, and see which certifications your coursework is heading toward.

## Team Members

- Humphrey Boahen
- Nazha Hossain

## Project Abstract

CertPath is a college course tracking and certification recommendation
system designed to help students connect their academic coursework with
relevant professional certifications. Users will enter or track the
classes they are taking during a semester, along with their major and
academic interests. Based on those courses, the system will recommend
certifications related to the subjects and skills covered in the
student's classes. The system will also help students organize their
semester courses and view their academic progress in one place. The goal
is to help students understand how their college coursework connects to
industry certifications and career development.

Our development process (Scrum, GitHub Projects board) is described in [PROCESS.md](PROCESS.md).

> Status: sign-in (email + password, and Google), onboarding, saved semesters and planned courses, and
> search of Southeast Missouri State University's public class schedule all run on Supabase.
> Planned courses are not registrations, and catalog listings don't mean a seat is available.

## Frontend

Requires Node.js 22.12+ (Vite 8 and Babel 8 also run on 20.19+).

```bash
cd frontend
npm install
npm run dev      # dev server at http://localhost:5173
npm test         # Jest: logic tests (tests/**/*.test.js, Node) + React component tests (tests/**/*.test.jsx,
                 # React Testing Library in jsdom); config: jest.config.js + babel.config.cjs + tests/setupComponentTests.js
npx jest --selectProjects components   # only the component tests
npm run lint     # ESLint
npm run build    # production build into dist/
```

If styles look missing after pulling changes, stop and restart `npm run dev`.

- **Environment:** copy `frontend/.env.example` to `frontend/.env.local` and fill in `VITE_SUPABASE_URL`,
  `VITE_SUPABASE_PUBLISHABLE_KEY` (publishable key only, never the service-role key) and
  `VITE_AUTH_PROVIDERS`. The app stops with a message naming any missing variable.
- **Font:** Inter (400–700) is loaded from Google Fonts in `frontend/index.html`. Offline, the app falls back
  to the system font (San Francisco / Segoe UI), so nothing breaks, it just looks slightly different.
- **Design tokens:** colours, shadows, radii, type sizes and animations are defined once in
  `frontend/src/index.css` (Tailwind v4 `@theme`) and used as utilities such as `bg-surface` and `text-ink-muted`.
- **Dark mode** follows the OS setting by overriding those tokens under `prefers-color-scheme: dark`.
  Use tokens rather than literal colours so new UI gets dark mode for free.
- **Tests** sit next to the code they cover (`*.test.js` in `src/features/` and `src/lib/`).

### Rotating greeting

The Schedule page opens with a short, playful greeting that changes each browser session and never
repeats the previous one. It reacts to the situation: a class starting within 30 minutes, a schedule
conflict, an empty semester, late night, early morning, Monday or Friday.

- Lines and tone rules: `frontend/src/features/greeting/greetingLines.js` (read its header before adding lines).
- Selection logic: `pickGreeting.js`; session memory: `greetingSession.js`; React hook: `src/hooks/useGreeting.js`.
- Login integration: `resetGreeting()` runs after an email sign-in, on the OAuth/email callback page and
  on sign-out, never on Supabase's `SIGNED_IN` event (it also fires on session recovery and tab refocus).
  The name comes from `getFirstName(user, profile)`: the onboarding answer first, then Google's
  metadata; never the email. Finishing onboarding shows "Welcome aboard, {name}" once.

## Sign-in and onboarding

Supabase Auth with PKCE. Signed-out visitors land on **`/welcome`**: one **Get started** button and
"Already have an account? Sign in" under it.

- **Get started** (`/get-started`) asks the onboarding questions first (first name, required; school,
  major and career goal, each skippable) and ends with **Save your plan**: create the account with Google
  or email + password. Answers are kept as a draft on the device (`features/onboarding/onboardingDraft.js`)
  through reloads, the email-confirmation link and the Google round trip; `/onboarding` saves them to
  `public.profiles` as soon as the student is signed in, then they land on the app.
- **`/onboarding`** also asks the questions itself when there's no draft (e.g. a new Google account
  from the sign-in page, or a confirmation link opened on another device).
- **Sign in** (`/sign-in`), **forgot / update password** and **`/auth/callback`** (Google and email links
  return here). Route guards in `features/auth/RouteGuards.jsx` send signed-out visitors to `/welcome`
  (and back to the page they wanted afterwards).
- Shared look: `components/flow/` (full-screen steps with Back + progress, big fields, option cards and a
  pinned bottom button).
- **Profiles:** `supabase/migrations/20261112220000_profiles.sql`. RLS lets each student read, create and
  change only their own row; no delete from the API. Students edit answers from Profile in the avatar menu.
- **Error messages** come from one place (`features/auth/authErrors.js`); sign-in failures never reveal
  whether an email has an account.

### Local development (recommended)

Requires Docker Desktop. Uses a throwaway local Supabase, so test accounts never touch the cloud project.

```bash
npx supabase start          # first run downloads images; prints the API URL and publishable key
npx supabase db reset       # apply all migrations from scratch
npx supabase test db        # pgTAP RLS tests (supabase/tests/database)
```

Point `frontend/.env.local` at it (`VITE_SUPABASE_URL=http://localhost:54321` and the printed publishable
key) and restart `npm run dev`. Confirmation and reset emails land in Mailpit at http://127.0.0.1:54324.
`supabase/config.toml` sets the site URL to `http://localhost:5173`, an 8-character password minimum and
email confirmation on (like the cloud default).

### Google

Set up in the Supabase dashboard (Authentication -> Providers -> Google) with a Google Cloud OAuth client
(Web application) whose authorized redirect URI is `https://<project-ref>.supabase.co/auth/v1/callback`
and JavaScript origin `http://localhost:5173`. Then `VITE_AUTH_PROVIDERS=google` shows the button.
To use Google against the local stack too, add `http://localhost:54321/auth/v1/callback` to the client,
put its id in `[auth.external.google]` in `supabase/config.toml` (`enabled = true`) and export
`SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_SECRET` before `npx supabase start`. Secrets never go in `frontend/`
env files or git. (Microsoft sign-in was removed for now.)

**Cloud project checklist** (dashboard, can't be done from code): Authentication -> URL Configuration:
Site URL = your app's URL; Redirect URLs = `<app>/auth/callback` and `<app>/update-password`. Then push the
`profiles` migration (`npx supabase db push`) after reviewing it; until then onboarding can't save on the
cloud project.

## Semesters, courses and the SEMO catalog

- **Your plan** lives in `semesters`, `planned_courses` and `planned_meetings`
  (`supabase/migrations/20261113061000_student_plans.sql`). RLS limits every row to its owner. New students
  see "Set up your first semester"; the selected semester is remembered on the device.
- **Add class** has two tabs. **Search Catalog** (the default once a semester is linked to a SEMO term)
  searches by code or title ("cs 155", "data"), shows each section's CRN, credits and meetings, warns about
  time conflicts without blocking, and plans a section by reference (`planned_courses.section_id`; meetings
  are read from the catalog, never copied). **Manual Entry** saves your own meetings to `planned_meetings`.
- **Adding a semester** means picking a season (Spring, Summer, Fall) and a year; it's named "Fall 2027"
  and a student can have only one semester per term (`supabase/migrations/20261202120000_semester_terms.sql`).
  If SEMO's catalog has that term it's linked automatically; otherwise link it later from the Search tab.
- **Semester dates** on the calendar are the season's usual months (Spring Jan–May, Summer Jun–Jul, Fall
  Aug–Dec), stretched to the linked term's real dates and to the semester's own classes if those run longer.
  Semesters are listed in date order, and with nothing remembered the page opens on the semester covering today
  (else the next one).
- **Classes go where their dates are:** a class you add or edit by hand with dates in another of your semesters
  is saved there ("Add to Fall 2026"), and the page switches to it. Dates in none of your semesters keep it in
  the selected one.
- Older semesters with a custom name ("My plan") are kept, listed last as "No term", with a **Set term** action.
- **Edit a class** you added by hand from its details sheet ("Edit class"): code, title, credits, dates and
  meeting times. Catalog sections can't be edited (their times come from SEMO); remove one and add another section.
- **Integration test** for saving edits, against the local stack only: see the header of
  `frontend/tests/integration/plannedCourseService.test.js` (skipped in a normal `npm test`).
- **Delete a semester** from the semester menu ("Delete Fall 2027"); its planned classes are deleted with it.
- The catalog (`courses`, `course_sections`, `section_meetings`) is read-only for signed-in students.
  Meeting times, days and dates are stored as structured columns, parsed by the importer.

### Scraping SEMO's schedule

`backend/scraper/` reads SEMO's public class schedule by selecting every available subject in one search,
then writes all sections to `backend/data/semo_schedule_<term>_ALL.json`. It locates the five-digit CRN in each
Banner heading so hyphen-separated title text is preserved. It's a separate Node project:

```bash
cd backend/scraper
npm install
npx playwright install chromium   # first time only
node semoScraper.js
```

### Importing the SEMO catalog

The scraper's JSON (`backend/data/semo_schedule_<term>_ALL.json`) is loaded by
`backend/scripts/import_semo_courses.py`, which validates every record and parses meeting text with
`backend/app/services/meeting_parser.py` ("9:30 am - 10:45 am" -> 09:30-10:45, "TR" -> Tue/Thu,
"Jan 19, 2027 - May 14, 2027" -> dates). Partial day/time pairs are retained with their source text but treated
as unscheduled, so they do not create calendar blocks. Both dry-run and real imports warn for each meeting with a
time but no days or days but no time, include the source line and course/meeting details, and tally each case; the
warnings do not block import. Both modes also list every invalid record with its source line and print a
valid/invalid tally. An import with invalid records is aborted before any database changes.

```bash
# Check a file without touching any database
backend/.venv/Scripts/python.exe backend/scripts/import_semo_courses.py backend/data/semo_schedule_202720_ALL.json --term 202720 --dry-run
# Import: reads SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY from the project-root .env (see .env.example)
backend/.venv/Scripts/python.exe backend/scripts/import_semo_courses.py backend/data/semo_schedule_202720_ALL.json --term 202720
```

The service-role key bypasses RLS: keep it in the root `.env` only (git-ignored), never in `frontend/`.
For the local stack, `npx supabase status -o env` prints the local URL and key.

### Running the backend (FastAPI)

The backend serves the API the frontend calls for features that need a server (AI recommendations, coming in
steps). It checks the student's Supabase access token on every protected route (`GET /api/me` returns who you
are) and allows browser calls only from `ALLOWED_ORIGINS`.

```powershell
# One-time setup (Python 3.11-3.14; the venv must be rebuilt if its base Python is removed)
py -V:Astral/CPython3.14.7 -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
Copy-Item backend\.env.example backend\.env   # then fill in SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY

# Run (http://localhost:8000; the frontend's VITE_API_URL points here by default)
cd backend; .venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

`backend/.env` is git-ignored. Student data is always read and written with the publishable key and the student's
own token (RLS applies). The optional `SUPABASE_SECRET_KEY` is used server-side only, for two things: writing shared
course research and deleting a student's own account (`DELETE /api/me`, Settings > Delete account). Without it,
both are off (account deletion answers 503 `account_deletion_unavailable`). It never goes to the frontend. The backend
stops at startup with a message naming any missing setting. It also needs `CERTPATH_KEY_ENCRYPTION_KEYS` (see
`backend/.env.example` for the one-line command that generates it).

### Settings page (`/settings`)

Opened from the avatar menu (Profile and Settings). Sections: **Profile** (name, school, major, career goal), **Account**
(email, sign-in method, change password for email accounts, sign out), **AI assistant** (key and shared results; the
Certifications page links here), **Calendar** (show the full day, highlight conflicts), **Appearance** (System / Light /
Dark), **About**, and **Delete account** (type DELETE to confirm; deletes the Auth user, and Postgres cascades every
student table). Calendar and appearance choices are saved per device in localStorage (`certpath.calendar.*`,
`certpath.appearance.theme`); `index.html` applies the theme before first paint by setting `data-theme` on `<html>`.

API: `GET /api/me` → `{ userId }`; `DELETE /api/me` → 204, or 401 / 429 (3 a minute) / 502 `unavailable` / 503
`account_deletion_unavailable`.

### AI features: bring your own key

Certification recommendations and the certification chat use each student's **own** Claude (Anthropic) or ChatGPT
(OpenAI) API key; CertPath provides none, and without a key those features stay off ("Get certification
recommendations" on the Certifications page). In **Settings > AI assistant** a student picks a provider and pastes a key:

- The backend tests the key with a tiny request (a few tokens, billed to the student's account), encrypts it with
  `CERTPATH_KEY_ENCRYPTION_KEYS`, and stores only the ciphertext and the last 4 characters
  (`public.ai_credentials`, migration `20261203090000_ai_credentials.sql`, owner-only RLS).
- The key is never sent back to the browser ("Saved key ending in ••7Q2x"), never logged, and only used for that
  student's own requests. Remove deletes it; deleting the account deletes it too.
- Only course codes and titles go to the AI provider, never names or emails.

**Course research** (`POST /api/recommendations/refresh`, `GET /api/recommendations`): when a student with a key opens
Certifications, the backend looks up each of their courses (every planned course in any semester, plus courses
marked "I've taken this") that it hasn't looked up for them yet, in the background, at most 8 per refresh. Each
course costs two AI calls on the student's own key: a web search for SEMO's course description and the certifications'
official exam objectives, then a structured summary. Results are saved per student (`public.course_research`,
migration `20261203120000_course_research.sql`); nothing is shared between students. Only links the web search actually
returned are kept as sources. A "Checking N new courses" card shows progress; key problems (invalid key, billing)
stop the batch and point to AI settings; after you save a new key (or add credit and press **Try again with my
key**) the failed courses continue from where they stopped, and finished ones are kept.

**Keeping lookups cheap:**
- Lookups use cheaper models than the chat: Claude Sonnet 5.5 (`ANTHROPIC_RESEARCH_MODEL`) or gpt-5.4-mini
  (`OPENAI_RESEARCH_MODEL`); the chat keeps Claude Opus 5.5 / gpt-6.2-astra.
- Shared results are **opt-in** (`profiles.share_course_research`, migration
  `20261204100000_profile_research_sharing.sql`): off until the student turns it on, either from a one-time card on
  Certifications or the **Shared course results** switch in AI settings. Off (or not chosen yet) means private both
  ways: nothing is added to the pool, nothing is taken from it, and every course is looked up with the student's own
  key and shown only to them. Results already taken from the pool stay until **Look up again**.
- Shared results (when opted in): which certifications a catalog course prepares for is the same for everyone, so each course in the
  official catalog (`public.courses`) is looked up once and reused by every student for free (stored in
  `public.shared_course_research`, migration `20261204090000_shared_course_research.sql`; re-checked after 180 days).
  Students can only read that table; the backend writes it with the project's **secret key** (`SUPABASE_SECRET_KEY`
  in `backend/.env`, server-only, used for nothing else), and only for catalog courses looked up under the catalog's
  own title, so nobody can plant results for others. Without the secret key nothing new is shared (existing shared
  results are still reused). Courses typed in by hand that aren't in the catalog are looked up for that student only.
  **Look up again** ignores shared results and refreshes them.
- Ask first: up to 3 new courses are looked up automatically; with more, the page asks ("Look up 9 more courses?
  About 18 AI requests on your key") and waits for **Look them up**. Approved courses aren't asked about again that
  session.

**Recommendation cards** (Certifications page): one card per certification, built in the browser from finished
research (`features/certifications/buildCertificationCards.js`) and shown as each course finishes, without waiting
for the rest. Each card shows the match strength, progress ("3 of 4 related courses"), the related courses (on your
calendar with its semester, taken, or not yet with an **I've taken this** button and an Undo), why it fits, and the
sources (AI-suggested, never official). Research keeps being checked while you use other pages
(`RecommendationsProvider` in the app layout), and a toast says when it's done, with a **View** link if you are
elsewhere. Research only starts when you open Certifications, never just because the app loaded. **Look up again**
(after a confirmation) clears your saved research and looks every course up again, for example to get newer wording.

**Certification chat** (`POST /api/ai/chat`): the **Ask AI** button on Certifications (a chat window bottom-right on
large screens, a sheet on phones and tablets) and **Ask about this** on a card. Each question is answered by your own
provider and key, which can search the web (Claude: up to 3 searches per answer). What is sent: your typed messages
(the last 12), plus your course codes and titles and your saved recommendations (names, reasons), never your name,
email or account id. Answers show their sources as links and are displayed as plain text. Nothing is saved: the
conversation lives only in the open page (gone after leaving it or pressing New chat). Limited to 20 questions per
minute per student.

Refresh request (`POST /api/recommendations/refresh`, all optional): `{"retryFailed": bool, "redoAll": bool,
"confirmed": bool, "approvedCodes": ["CS480"]}`. Response: `{"queued": [...], "copied": [...], "needsConfirmation":
[...]}`: queued = looked up now with the student's key, copied = filled in from shared results, needsConfirmation =
waiting for the student's OK (nothing queued).

Chat request: `{"messages": [{"role": "user" | "assistant", "content": "..."}], "focusSlug": "comptia-security-plus"}`
(1-24 messages, each up to 4000 characters, the last one the student's; `focusSlug` optional). Response:
`{"reply": "...", "sources": [{"url": "...", "title": "..."}]}`. Errors (`{"detail": {"kind": ...}}`): 401 not signed
in, 409 `no_key` / `key_unreadable`, 422 `invalid_request`, 429 `too_many_requests`, 400 key problems (`invalid_key`,
`billing`, `no_access`), 502 temporary provider problems (`rate_limited`, `unavailable`, `refused`, `bad_output`).

Opt-in integration test for the key storage (local stack only): see the header of
`backend/tests/test_local_db_keys.py`.

### Backend tests

```bash
backend/.venv/Scripts/python.exe -m pip install -r backend/requirements.txt
backend/.venv/Scripts/python.exe -m pytest backend/tests -v
```

Tests use fake Supabase settings and never contact a real project.

## Continuous integration

`.github/workflows/ci.yml` runs on every push to `main` and every pull request (and by hand from the Actions tab).
The badge at the top shows the latest result on `main`. Four jobs run in parallel:

| Job | What it runs |
|---|---|
| Frontend | `npm run lint`, Jest (logic and component tests), `npm run build` |
| Backend | `pytest` |
| Scraper data | Jest checks on the scraped SEMO schedule in `backend/data/` |
| Database | A throwaway local Supabase stack: pgTAP RLS tests, then the frontend and backend integration tests |

No secrets are needed: unit tests mock Supabase and the AI providers, and the database job uses the local stack's
standard demo keys, never Supabase Cloud. Click the badge to see each run's logs.

Dependabot (`.github/dependabot.yml`) checks the frontend, scraper, root and backend dependencies and the CI actions
every week (actions monthly) and opens pull requests: minor and patch updates grouped per folder, major versions on
their own. Security fixes arrive as soon as an advisory is published. CI tests every one of these pull requests.

## Project workflow

This repo uses the Context Engineering PRP workflow (`/generate-prp`, `/execute-prp`); project rules
are in `CLAUDE.md` and task tracking in `.claude/context/TASK.md`.

## Folder layout

```text
CertPath/
├── frontend/            React + Vite app (src/, tests/); its own package.json
├── backend/             FastAPI app (app/, tests/, requirements.txt)
│   ├── data/            Scraped SEMO schedule JSON (input for the importer)
│   ├── scraper/         Node + Playwright scraper for SEMO's public schedule; its own package.json
│   └── scripts/         import_semo_courses.py (loads backend/data/ into Supabase)
├── supabase/            config.toml, migrations/, tests/database/ (pgTAP)
├── docs/                SPEC.md, ACCEPTANCE.md (AC-x.y criteria, one named test each), TASKS.md; course/ (SRS, worksheets)
├── .github/workflows/   ci.yml: runs every test suite on GitHub (see Continuous integration)
├── .claude/             Claude Code context, PRPs, commands
└── package.json         Project-root tools only: the Supabase CLI (npx supabase ...)
```

The root `.env` (git-ignored, see `.env.example`) holds the importer's settings; `backend/.env` and
`frontend/.env.local` hold the backend's and frontend's.

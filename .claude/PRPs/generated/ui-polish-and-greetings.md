name: "UI Polish Pass + Rotating Quirky Greetings"
description: |
  Bring the CertPath frontend from "clean admin dashboard" to the polish of a
  consumer iOS app (reference feel: Cal AI, Rocket Money). Adds a rotating,
  context-aware, personality-driven greeting that will use the student's first
  name once Supabase Auth lands. Then moves the app from mock data to real data:
  a meetings-based course model (Phase 2.5) and Supabase Auth, student tables with
  RLS, normalized catalog meetings and catalog search (Phase 9).

## Purpose
Give an implementation agent everything needed to deliver the visual overhaul and
the greeting system in one pass, with phase-by-phase validation.

## Core Principles
1. **Context is King**: every file referenced below was read while writing this PRP.
2. **Validation Loops**: lint + build after every phase; Vitest for new logic.
3. **No new UI dependencies**: CSS transitions only (no Framer Motion). Only new
   dev dependency is Vitest (already in the planned stack).
4. **Global rules**: follow `CLAUDE.md` (JS/JSX only, Tailwind, files < 500 lines,
   business logic out of components, accessibility, loading/empty/error states).

---

## Goal
1. A unified design-token system (one accent, semantic surface/label tokens,
   one shadow scale, one radius scale, Inter font, real type scale) that every
   component uses — no hardcoded `bg-white` / hex colors in components.
2. A rotating greeting on the Schedule page: new pick per login, never repeats
   the previous pick, context-aware (time of day, weekday, class soon, conflict,
   empty semester, first login), uses the student's **first name** when known and
   a graceful nameless variant when not.
3. A semester summary card (credits, classes, weekly hours, next class).
4. Apple Calendar–grade calendar details (now-line, today circle, 12-hour times,
   cleaner events, conflict highlighting, dimmed empty weekends).
5. Animated sheets/dialogs with a shared `Sheet` component, press feedback,
   sliding segmented controls.
6. Restyled Add Class form (iOS grouped rows), Course Details (hero header,
   grouped list, confirm-before-delete), Certifications (provider monogram,
   readiness ring, hero line), iOS-style tab bar, simplified floating add button.
   Replace the desktop sidebar (only 3 items) with a slim top bar: logo, a
   Schedule | Certifications segmented control, and a profile avatar menu.
7. Dark mode via `prefers-color-scheme`.
8. A frontend course model that matches the real SEMO catalog: a course has a list of
   meetings, each with its own days, times, location and date range, and online/TBA
   meetings with no set time (Phase 2.5, before any UI phase builds on the old shape).
9. Real data (Phase 9): Supabase Auth, student-owned semester/plan tables with RLS,
   normalized meeting columns in the catalog, and a working catalog search that replaces
   the mock courses.

## Why
- First impression: the app currently reads like an internal tool; students
  compare it to the polished consumer apps on their phones.
- The greeting adds personality cheaply and becomes the hook for useful nudges
  ("CS445 starts in 12 minutes").
- Token cleanup is a prerequisite for dark mode and for every future screen
  (auth screens, catalog search, onboarding).

## What

### User-visible behavior
- Schedule header shows e.g. **"Look who's back, Humphrey"** / *"Your schedule
  missed you. Weirdly."* — different on the next login, never the same twice in a row.
- Until auth exists, no name is available → nameless variants are shown
  (e.g. **"Look who's back"**). The string "Student" / "undefined" / an email prefix
  must never appear as a name.
- Live contexts (class within 30 min, schedule conflict) override the pinned
  greeting while they are true.
- Summary card under the greeting; calendar below.
- All dialogs slide up (mobile) / scale-fade in (desktop) and animate out.

### Success Criteria
- [ ] `npm run lint`, `npm run build`, `npm test` all pass in `frontend/`.
- [ ] No component file contains `bg-white`, `#fff`, `#ffffff`, `#f6f6fd`, `#fafafb`,
      `#f3f3f5`, `#3a3a3c`, or `text-red-600` (grep gate below). Course colors in
      `useCalendarState.js` are the only allowed palette literals.
- [ ] No text smaller than 11px anywhere (grep gate: no `text-[9px]`, `text-[10px]`).
- [ ] Greeting rotates per session, no immediate repeat, nameless fallback works.
- [ ] Unit tests: `pickGreeting`, `fillTemplate`, `getFirstName`, `formatTime12h`,
      `findConflicts`, `getSemesterSummary` — each with expected / edge / failure cases.
- [ ] Course Details shows "Fall 2024", not `fall2024`.
- [ ] Removing a course requires confirmation.
- [ ] Desktop uses a top bar (logo, Schedule | Certifications, profile avatar); `Sidebar.jsx` is gone.
- [ ] Verified visually at 320px, 390px, 768px, 1280px in light and dark mode.
- [ ] `prefers-reduced-motion` disables all new animations (existing rule in `index.css` covers transitions — verify keyframe animations too).

- [ ] (Phase 2.5) Courses carry `meetings[]`; a course with a lecture + a WEB/TBA meeting renders
      the lecture on the grid and the online meeting in an "Online / no set time" list.
- [ ] (Phase 2.5) Conflicts respect meeting date ranges; meetings outside their date range don't
      appear on calendar dates outside that range.
- [ ] (Phase 9) Students can sign up, sign in, sign out and reset their password; app routes require a session.
- [ ] (Phase 9) Semesters and planned courses persist in Supabase; RLS tests prove a student
      cannot read or change another student's rows.
- [ ] (Phase 9) Catalog search finds SEMO sections by code or title and adds a section to the plan.
- [ ] (Phase 9) `pytest` passes for the meeting parser; `supabase test db` passes for RLS.

### Out of scope (record in TASK.md "Discovered During Work")
- (Onboarding was here; it is now Phase 8.5E.)
- Agenda/"Today" list view for mobile — nice-to-have, separate task.
- Certification recommendations from real coursework (Phase 4 of TASK.md); the page stays on mock data.
- Seat counts, waitlists, prerequisites, or any claim that a section is open for registration.
- A Settings page. When it's built, add a "Show full day" toggle wired to `CalendarGrid`'s existing
  `showFullDay` prop (the default stays 6 AM–11 PM at the user's request; see TASK.md).
- Seasonal greetings (finals week, registration) — needs an academic calendar.

---

## All Needed Context

### Documentation & References
```yaml
- docfile: CLAUDE.md
  why: Stack rules, file-size limit, testing rule (expected/edge/failure), no TypeScript.

- docfile: .claude/context/PLANNING.md
  why: Architecture; auth is Supabase Auth; frontend talks to Supabase directly for student data.

- docfile: .claude/context/TASK.md
  why: Add this task + discovered items; auth tasks are still open.

- url: https://tailwindcss.com/docs/theme
  why: Tailwind v4 `@theme` tokens -> utilities (e.g. --color-surface => bg-surface).
  critical: v4 does NOT read tailwind.config.js unless `@config` is used. It is currently dead config.

- url: https://tailwindcss.com/docs/dark-mode
  why: v4 dark mode; we override CSS variables under prefers-color-scheme instead of adding `dark:` everywhere.

- url: https://tailwindcss.com/docs/animation
  why: Defining keyframes via `@theme { --animate-*: ...; @keyframes ... }` in v4.

- url: https://supabase.com/docs/reference/javascript/auth-onauthstatechange
  why: Event names (INITIAL_SESSION, SIGNED_IN, SIGNED_OUT, TOKEN_REFRESHED, USER_UPDATED).
  critical: SIGNED_IN can fire on session recovery / tab refocus, not only on a real login. Do NOT use it as the rotation trigger.

- url: https://supabase.com/docs/reference/javascript/auth-signup
  why: `options.data` stores user_metadata (first_name) at sign-up — the planned name source.

- url: https://vitest.dev/guide/
  why: Install + `vitest run`; check peer range against vite@8 before pinning.

- url: https://fonts.google.com/specimen/Inter
  why: Font with tabular numerals; load via <link> in index.html (no npm dep).

- url: https://developer.apple.com/design/human-interface-guidelines/typography
  why: Reference type scale (Large Title 34, Title 1 28, Headline 17, Body 17/15, Footnote 13, Caption 12).

# Phase 9 (data + backend)
- url: https://supabase.com/docs/guides/database/postgres/row-level-security
  why: Policy syntax; use `(select auth.uid())` in policies (the performance section explains why).
- url: https://supabase.com/docs/guides/local-development/testing/overview
  why: pgTAP database tests run with `npx supabase test db` against the local Docker stack.
- url: https://supabase.com/docs/guides/auth/passwords
  why: signUp / signInWithPassword / resetPasswordForEmail / updateUser, email confirmation behavior.
- url: https://supabase.com/docs/reference/javascript/select
  why: Embedded selects (courses -> course_sections -> section_meetings) and `!inner` joins for filtering on a child table.
- url: https://supabase.com/docs/reference/javascript/or
  why: `.or()` takes a raw PostgREST filter string — commas and parentheses in user input break it (see gotchas).
- url: https://supabase.com/docs/guides/auth/social-login/auth-google
  why: Google client setup; local callback (docs use 127.0.0.1; we use localhost:54321 because of Microsoft); config.toml [auth.external.google].
- url: https://supabase.com/docs/guides/auth/social-login/auth-azure
  why: Provider `azure`, `email` scope, common tenant URL, xms_edov claim, localhost (not 127.0.0.1) for local dev.
- url: https://learn.microsoft.com/en-us/entra/identity-platform/howto-add-branding-in-apps
  why: Required "Sign in with Microsoft" button styles.
- url: https://developers.google.com/identity/branding-guidelines
  why: Required Google sign-in button styles.
- url: https://docs.pytest.org/en/stable/getting-started.html
  why: Pytest is not installed yet in backend/.venv.

- file: supabase/migrations/20261112061521_create_course_catalog.sql
  why: Existing catalog tables (courses, course_sections, section_meetings). Meeting fields are TEXT today.
- file: supabase/migrations/20261112070241_import_semo_catalog_rpc.sql.sql
  why: SECURITY DEFINER importer RPC (service_role only). Extend it, don't replace the validation.
- file: backend/scripts/import_semo_courses.py
  why: Validates the scraper JSON and calls the RPC. The meeting parser plugs in here.
- file: data/semo_schedule_202720_*.json
  why: Real value formats (see "SEMO data formats" below).
```

### SEMO data formats (surveyed from data/*.json on 2026-11-12)
```text
timeRange : "9:30 am - 10:45 am" | "TBA"
days      : "" | "M" | "T" | "W" | "R" | "F" | "MW" | "TR" | "MWF" | "MR" | "MWRF" | "MTWRFSU"
            Banner letters: U=Sun(0) M=Mon(1) T=Tue(2) W=Wed(3) R=Thu(4) F=Fri(5) S=Sat(6)
dateRange : "Jan 19, 2027 - May 14, 2027"
location  : room name, or "WEB" for online
type      : "Lecture Only Course" | "Lecture/Lab Course" | "Lab/Clinical/Studio Course" |
            "Internship/Practicum" | "Ind Study/Dir Reading/Thesis" | "Thesis"
A section can have several meetings, e.g. a Thursday lecture plus a WEB meeting with timeRange "TBA" and days "".
Term 202720 sections run Jan–May 2027 (Spring 2027).
```

### Current codebase (relevant parts)
```text
frontend/
├── index.html                      # title only; no font link
├── tailwind.config.js              # DEAD under Tailwind v4 (accent #7c3aed conflicts with @theme #5b5bd6)
├── postcss.config.js               # @tailwindcss/postcss
├── vite.config.js
├── eslint.config.js                # browser globals, react-hooks, react-refresh
└── src/
    ├── index.css                   # @theme tokens + :root vars + @layer components (btn-*, card, app-field, app-dialog...)
    ├── App.jsx                     # BrowserRouter; AppLayout -> / (Schedule), /certifications
    ├── lib/supabaseClient.js       # createClient(VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY)
    ├── hooks/useCalendarState.js   # view state + COURSE_COLORS (tailwind class strings)
    ├── pages/
    │   ├── SchedulePage.jsx        # "Hello, Student" header, mock courses (days as "135"), modals
    │   └── CertificationsPage.jsx  # mock certs, coursesTaken = ['CS445','MA223']
    └── components/
        ├── FloatingAddButton.jsx   # speed dial with ONE action + text-shadow label hack
        ├── layout/{AppLayout,Sidebar,BottomNav}.jsx
        ├── calendar/{Calendar,CalendarGrid(404 lines),CalendarEvent,CalendarViewSwitcher}.jsx
        ├── courses/{AddClassModal(319 lines),CourseDetails}.jsx
        └── semesters/{SemesterSelector,AddSemesterModal}.jsx
```

### Desired additions
```text
frontend/src/
├── features/greeting/
│   ├── greetingLines.js            # data only: CONTEXT_LINES + POOL_LINES
│   ├── pickGreeting.js             # pure: detectContexts, pickGreeting, fillTemplate, getFirstName
│   └── pickGreeting.test.js
├── features/schedule/
│   ├── scheduleStats.js            # pure: getSemesterSummary, getNextClass, findConflicts
│   └── scheduleStats.test.js
├── lib/
│   ├── time.js                     # pure: timeToMinutes, formatTime12h, formatTimeRange12h
│   └── time.test.js
├── hooks/
│   ├── useGreeting.js              # sessionStorage pin, localStorage last-id, live contexts, resetGreeting()
│   └── useNow.js                   # current Date, ticks every 60s (now-line, "class soon")
└── components/
    ├── ui/
    │   ├── Sheet.jsx               # shared animated dialog/bottom sheet (replaces 3 copies)
    │   ├── ConfirmSheet.jsx        # destructive confirmation (action-sheet style)
    │   ├── SegmentedControl.jsx    # sliding-pill control (view switcher + Add Class tabs)
    │   └── ProgressRing.jsx        # SVG ring (credits target, cert readiness)
    ├── layout/
    │   ├── TopBar.jsx              # desktop nav (replaces Sidebar.jsx, which is deleted)
    │   └── ProfileMenu.jsx         # avatar button + dropdown (desktop top bar and mobile page headers)
    ├── dashboard/
    │   ├── Greeting.jsx
    │   └── SemesterSummary.jsx
    └── calendar/
        └── NowIndicator.jsx
```
Phase 2.5 and Phase 9 additions:
```text
frontend/src/
├── features/schedule/
│   ├── courseModel.js              # 2.5: normalizeCourse, isScheduledMeeting, isMeetingOnDate, mock courses
│   ├── courseModel.test.js
│   ├── mappers.js                  # 9: DB rows <-> frontend course shape
│   └── mappers.test.js
├── features/auth/
│   ├── AuthProvider.jsx            # 8.5: session context (session, user, loading)
│   ├── RequireAuth.jsx             # 8.5: route guard -> /sign-in, remembers the intended path
│   └── RequireOnboarding.jsx       # 8.5: signed in but not onboarded -> /onboarding
├── features/onboarding/onboardingForm.js (+ test)   # 8.5: fields, options, validation
├── components/auth/ProviderButtons.jsx             # 8.5: Continue with Google / Microsoft
├── hooks/
│   ├── useAuth.js
│   ├── useSemesters.js             # 9: load/create semesters (loading/error/empty)
│   ├── usePlannedCourses.js        # 9: load/add/remove planned courses for a semester
│   └── useCatalogSearch.js         # 9: debounced search
├── services/
│   ├── authService.js              # 8.5: thin wrappers over supabase.auth (+ OAuth, error mapping)
│   ├── profileService.js           # 8.5
│   ├── semesterService.js
│   ├── plannedCourseService.js
│   └── catalogService.js
├── pages/
│   ├── SignInPage.jsx  SignUpPage.jsx  ForgotPasswordPage.jsx  UpdatePasswordPage.jsx   # 8.5
│   ├── AuthCallbackPage.jsx  OnboardingPage.jsx                                         # 8.5
└── components/courses/
    └── CatalogSearch.jsx           # 9: replaces the "Coming soon" tab in AddClassModal

backend/
├── app/services/meeting_parser.py  # 9: Banner text -> structured meeting fields
├── tests/conftest.py               # puts backend/ on sys.path
└── tests/test_meeting_parser.py

supabase/
├── migrations/<ts>_normalize_section_meetings.sql
├── migrations/<ts>_profiles.sql               # 8.5
├── migrations/<ts>_student_plans.sql
├── tests/database/profiles_rls.test.sql        # 8.5, pgTAP
└── tests/database/student_plans_rls.test.sql   # pgTAP
```

Delete `frontend/tailwind.config.js` only after confirming the build output is identical without it (it is untracked and unused under v4).

### Known gotchas
```js
// CRITICAL: Tailwind v4 — tokens live in `@theme` in index.css. tailwind.config.js is ignored.
//   A token `--color-surface` generates `bg-surface`, `text-surface`, `border-surface`.
//   For dark mode, declare tokens in @theme as var() references to :root vars, e.g.
//   @theme { --color-surface: var(--surface); }  :root { --surface: #fff }  and override --surface
//   under @media (prefers-color-scheme: dark). (Use `@theme inline` if utilities must resolve the var at use-site.)
// CRITICAL: Existing utilities in use that must keep working: text-ink, text-ink-soft, text-ink-muted,
//   text-ink-faint, border-line, bg-fill, bg-fill-strong, bg-accent-soft, and var(--app-*) in arbitrary values.
//   Either keep these names (mapped to the new tokens) or update every usage — grep before removing any.
// CRITICAL: React 19 StrictMode double-invokes effects in dev. useGreeting must be idempotent:
//   read sessionStorage first; only pick + write if absent. Never pick inside render without memo/state init.
// CRITICAL: sessionStorage/localStorage can throw (private mode, blocked storage). Wrap every access in try/catch
//   and fall back to an in-memory pick.
// CRITICAL: Supabase SIGNED_IN fires on session recovery/refocus. Rotation is triggered by an explicit
//   resetGreeting() call from the future login form after signInWithPassword succeeds, and by SIGNED_OUT
//   (clear pin). New browser session = empty sessionStorage = new pick, which covers the pre-auth period.
// CRITICAL: Names render as React text children only. Never dangerouslySetInnerHTML. fillTemplate does plain
//   string replacement of {name}/{course}/{minutes}; unknown tokens are left out cleanly (see tests).
// CRITICAL: Course `days` is a string of weekday digits, Sunday=0 ("135" = Mon/Wed/Fri). Times are "HH:MM" 24h.
//   Reuse timeToMinutes semantics from CalendarGrid.jsx (regex-validated, null on bad input) — move it to lib/time.js
//   and import it in CalendarGrid instead of duplicating.
// CRITICAL: Modals currently `return null` when closed, so exit animations are impossible. Sheet must stay mounted
//   during the exit transition (track `isRendered` + `isVisible`, unmount on transitionend or after a timeout fallback).
// CRITICAL: Keep CalendarGrid.jsx under 500 lines — the now-line goes in NowIndicator.jsx.
// CRITICAL: ESLint uses browser globals; in test files import { describe, it, expect } from 'vitest' explicitly.
// CRITICAL: Vitest version must declare vite@8 in its peer range — check `npm view vitest peerDependencies` first.
// GOTCHA: CourseDetails shows course.semester (an id like "fall2024"). Pass the semester name in from SchedulePage.
// GOTCHA: `{course.credits && ...}` renders "0" when credits is 0. Use `credits != null`.
// GOTCHA: Sheet must trap focus, close on Escape, restore focus to the trigger, and lock body scroll.

// ---- Phase 2.5 / Phase 9 ----
// CRITICAL: After Phase 2.5, nothing reads course.days / course.startTime / course.endTime directly.
//   Times and days live on course.meetings[]. grep for `course.startTime` and `course.days` to find stragglers.
// CRITICAL: A meeting with no days or no valid times (TBA / WEB) is "unscheduled": it never goes on the grid,
//   never conflicts, and adds 0 weekly minutes, but it still counts toward credits and class count (per course).
// CRITICAL: Two meetings of the SAME course are never reported as a conflict with each other.
// CRITICAL: Dates are ISO "YYYY-MM-DD" strings compared as strings. Build "today" with local getFullYear/
//   getMonth/getDate — never toISOString(), which shifts to UTC and is a day off in the evening (US time zones).
// CRITICAL: Never edit a migration that may already be applied to the cloud project. Add new ones with
//   `npx supabase migration new <name>`. The existing "...import_semo_catalog_rpc.sql.sql" double extension
//   is cosmetic; leave it unless you confirm it was never applied.
// CRITICAL: Catalog tables are readable by `authenticated` only. Until sign-in works, catalog queries return [].
// CRITICAL: Use the publishable key in the browser. The service_role key is only for backend/scripts (reads the
//   project-root .env). Never import it in frontend code; never put it in a VITE_ variable.
// CRITICAL: RLS policies use `(select auth.uid())`, and every student table gets user_id uuid NOT NULL
//   DEFAULT auth.uid() REFERENCES auth.users ON DELETE CASCADE. Child-row inserts must also check the parent
//   belongs to the same user (otherwise a student could attach rows to someone else's semester id).
// CRITICAL: PostgREST `.or()` filter strings: strip everything except letters, digits, spaces and '-'
//   from the search text before interpolating, or a comma/parenthesis breaks (or alters) the filter.
//   Course codes are stored without spaces ("CS101"), so also try the query with spaces removed.
// GOTCHA: Supabase Cloud requires email confirmation by default; signUp returns a user with no session.
//   Show a "check your email" state instead of treating it as a failure.
// GOTCHA: supabase/config.toml has site_url http://127.0.0.1:3000 but Vite serves :5173. Fix it for local dev,
//   and tell the user to set Site URL + redirect URLs in the Supabase dashboard for the cloud project.
// GOTCHA: backend/requirements.txt is UTF-16 (written by PowerShell `pip freeze >`). Re-save as UTF-8 when
//   adding pytest, or pip/diff tools may choke on it.
// GOTCHA: SEMO term labels: derive "Spring 2027" from the term's meeting start dates (Jan–May = Spring,
//   Jun–Jul = Summer, Aug–Dec = Fall) rather than guessing the Banner term-code convention.
```

---

## Implementation Blueprint

### Data: greeting lines (`features/greeting/greetingLines.js`)

Shape:
```js
// { id, greeting, greetingAnon, subtitle }
// greeting may contain {name}; greetingAnon is used when no first name is known.
// subtitle may contain {course} and {minutes} (only in live contexts).
```

Context lines — `CONTEXT_LINES` is an object keyed by context; each value is an array (pick randomly within it):

| Context key | id | greeting | greetingAnon | subtitle |
|---|---|---|---|---|
| `classSoon` | `soon-1` | Heads up, {name} | Heads up | {course} starts in {minutes} minutes. |
| `classSoon` | `soon-2` | Clock's ticking, {name} | Clock's ticking | {course} in {minutes}. Go, go, go. |
| `conflict` | `conflict-1` | Uh oh, {name} | Uh oh | Two classes want the same slot. Let's sort it out. |
| `conflict` | `conflict-2` | Small hiccup, {name} | Small hiccup | You can't be in two places at once. Yet. |
| `firstLogin` | `first-1` | Welcome aboard, {name} | Welcome aboard | Let's build a semester you'll actually like. |
| `emptySemester` | `empty-1` | Blank slate, {name} | Blank slate | Add your first class and we'll handle the rest. |
| `emptySemester` | `empty-2` | Fresh start, {name} | Fresh start | An empty calendar is just potential, sitting there. |
| `lateNight` | `night-1` | Still up, {name}? | Still up? | Your schedule will still be here after you sleep. |
| `lateNight` | `night-2` | Night owl mode, {name} | Night owl mode | Plan now, nap later. |
| `earlyMorning` | `morning-1` | You're up early, {name} | You're up early | The coffee hasn't even kicked in yet. |
| `earlyMorning` | `morning-2` | Rise and plan, {name} | Rise and plan | Early birds get the good time slots. |
| `noClassesToday` | `free-1` | Free day, {name} | Free day | Nothing on the calendar. Use it well (or don't). |
| `monday` | `monday-1` | New week, {name} | New week | Fresh calendar, zero excuses. |
| `friday` | `friday-1` | Almost there, {name} | Almost there | One more push, then the weekend. |

Random pool — `POOL_LINES`:

| id | greeting | greetingAnon | subtitle |
|---|---|---|---|
| `pool-legend` | Hey {name}, future legend | Hey, future legend | Your degree won't plan itself. Probably. |
| `pool-back` | Look who's back, {name} | Look who's back | Your schedule missed you. Weirdly. |
| `pool-ready` | Ready when you are, {name} | Ready when you are | Let's turn "someday" into a semester plan. |
| `pool-ohhey` | Oh hey, {name} | Oh hey there | Your future self will thank you for this. |
| `pool-chat` | {name} has entered the chat | Look who just walked in | Classes, credits and big plans incoming. |
| `pool-brain` | Big brain energy, {name} | Big brain energy | Let's put it on a calendar. |
| `pool-twist` | Plot twist, {name}: you're organized | Plot twist: you're organized | Plan your semester, track your courses, stay smug. |
| `pool-atit` | Back at it, {name} | Back at it | Another step closer to that diploma. |
| `pool-wizard` | Hi {name}, schedule wizard | Hi there, schedule wizard | Fewer 8 AMs is the goal. |
| `pool-welcome` | Welcome back, {name} | Welcome back | Credits don't count themselves. Well, here they do. |
| `pool-captain` | Captain {name}, reporting in | Captain on deck | Your semester awaits your orders. |
| `pool-main` | Main character energy, {name} | Main character energy | Every great story needs a solid schedule. |
| `pool-snack` | Hey {name}, grab a snack | Grab a snack | This is the fun kind of planning. Promise. |
| `pool-vibes` | Good vibes only, {name} | Good vibes only | And zero overlapping classes. |
| `pool-boss` | Boss move, {name} | Boss move | Planning ahead is basically a superpower. |
| `pool-hq` | Welcome to HQ, {name} | Welcome to HQ | Mission: graduate. Status: in progress. |
| `pool-ontrack` | On track, {name} | On track | Little plans, big diploma. |
| `pool-scholar` | Hey there, {name} | Hey there, scholar | Let's make this semester a good one. |
| `pool-again` | Oh, it's you again, {name} | Oh, it's you again | The best kind of regular. |
| `pool-level` | Level up, {name} | Level up | Every class is XP toward the big one. |

Tone rules (enforce in review, document at top of the file as a comment):
- Playful, never mean; no jokes about grades, failing, money or stress.
- Greeting headline ≤ 30 characters before `{name}` substitution (unit-test this).
- No emoji.

### Pure logic (`features/greeting/pickGreeting.js`)

```js
// Context detection — priority order matters (first match wins).
// LIVE contexts are recomputed every render and override the pinned pick.
export const LIVE_CONTEXTS = ['classSoon', 'conflict']
export const PINNED_CONTEXT_PRIORITY = [
  'firstLogin', 'emptySemester', 'lateNight', 'earlyMorning', 'noClassesToday', 'monday', 'friday',
]

export function detectContexts({ now, courses, isFirstLogin }) {
  // returns { classSoon: {course, minutes} | null, conflict: bool, firstLogin, emptySemester,
  //           lateNight (hour >= 23 || hour < 4), earlyMorning (5 <= hour < 8),
  //           noClassesToday (courses non-empty && none meet on now.getDay()),
  //           monday (day 1), friday (day 5) }
  // classSoon: earliest course today whose start is 0 < minutesUntil <= 30 (use getNextClass from scheduleStats.js)
  // conflict: findConflicts(courses).length > 0
}

export function pickGreeting({ contexts, lastId, random = Math.random }) {
  // 1. first truthy key in PINNED_CONTEXT_PRIORITY -> candidates = CONTEXT_LINES[key]
  // 2. else candidates = POOL_LINES
  // 3. filter out lastId (unless that leaves nothing)
  // 4. return candidates[Math.floor(random() * candidates.length)]  (clamp index for random()===1 edge)
}

export function pickLiveGreeting({ contexts, random }) {
  // 'classSoon' then 'conflict'; returns line or null
}

export function fillTemplate(line, { name, course, minutes }) {
  // headline = name ? line.greeting.replace('{name}', name) : line.greetingAnon
  // subtitle = replace {course} / {minutes}; if a needed value is missing, return null so caller falls back
  // returns { id, headline, subtitle }
}

export function getFirstName(user) {
  // user?.user_metadata?.first_name || first word of user_metadata.full_name || null
  // trim, collapse whitespace, cap at 24 chars; NEVER derive from email
}
```

### Pure logic (`features/schedule/scheduleStats.js`, `lib/time.js`)

```js
// lib/time.js
export const timeToMinutes = (t) => /* moved from CalendarGrid.jsx, identical behavior */
export const formatTime12h = (t) => // "09:00"->"9 AM", "10:30"->"10:30 AM", "12:00"->"12 PM", "00:15"->"12:15 AM", bad -> ""
export const formatTimeRange12h = (a, b) => // "9–10 AM" when same meridiem, "11:30 AM – 12:45 PM" otherwise

// scheduleStats.js
export function getSemesterSummary(courses) // { credits, classCount, weeklyMinutes }
  // weeklyMinutes = sum over courses of (end-start) * number of meeting days; skip invalid times
export function getNextClass(courses, now)   // { course, minutesUntil } for the next meeting today, else null
export function findConflicts(courses)       // [{ a: id, b: id, day }] for pairs sharing a weekday with start < otherEnd && otherStart < end
  // back-to-back (end === start) is NOT a conflict
```

### Task list (in order — run Level 1 validation after every phase)

```yaml
Phase 0 — Test runner:
  Task 0.1 INSTALL vitest (dev) in frontend/; confirm vite@8 peer support first.
  Task 0.2 MODIFY frontend/package.json: add "test": "vitest run".
  Task 0.3 Verify `npm test` runs (with zero tests it should report none found — add the first test file in Phase 2 before treating as a gate).

Phase 1 — Design foundation:
  Task 1.1 MODIFY frontend/index.html:
    - Add Google Fonts preconnect + Inter (400,500,600,700) link.
    - <meta name="theme-color"> for light and dark.
  Task 1.2 MODIFY frontend/src/index.css:
    - Single accent (#5b5bd6 — keep current). Semantic tokens in @theme mapped to :root vars:
      canvas, surface, surface-raised, grouped (iOS grouped bg), separator, label (=ink), label-secondary,
      label-tertiary, fill, fill-strong, accent, accent-soft, danger, danger-soft, success, success-soft.
    - KEEP existing utility names (ink, ink-soft, ink-muted, ink-faint, line, fill, fill-strong, accent-soft)
      as aliases so nothing breaks mid-migration.
    - Shadow scale: --shadow-sm: 0 1px 2px rgb(0 0 0/.04); --shadow-md: 0 1px 2px rgb(0 0 0/.04), 0 8px 24px rgb(0 0 0/.06);
      --shadow-lg: 0 2px 6px rgb(0 0 0/.06), 0 24px 64px rgb(0 0 0/.16).
    - Radius scale: row 12px, card 20px, sheet 28px.
    - Type scale utilities (via @layer components or @utility): .text-large-title (32/1.1, 700, -0.02em),
      .text-title (22/1.2, 700), .text-headline (17/1.3, 600), .text-body (15/1.45), .text-footnote (13/1.4),
      .text-caption (12/1.35). Body font: Inter, then -apple-system fallbacks; font-feature-settings "tnum" on .tabular.
    - Keyframes: sheet-up, sheet-down, fade-in, fade-out, pop-in (scale .96->1), greeting-in (opacity + 6px rise).
    - Add `.pressable` = transition-transform + active:scale-[0.97]; apply to app-button-*, app-icon-button.
    - Replace hardcoded #ffffff / #3a3a3c in @layer components with tokens.
  Task 1.3 DELETE frontend/tailwind.config.js after confirming build output unchanged (it's unused in v4).
  Task 1.4 SWEEP components: replace bg-white -> bg-surface, hex literals -> tokens, text-red-* -> danger tokens.
    Remove ~80% of uppercase micro-labels (keep at most one per screen); minimum size text-caption (12px), 11px only for calendar hour labels.

Phase 2 — Pure logic + tests:
  Task 2.1 CREATE lib/time.js (+ time.test.js). MODIFY CalendarGrid.jsx to import timeToMinutes from it.
  Task 2.2 CREATE features/schedule/scheduleStats.js (+ test).
  Task 2.3 CREATE features/greeting/greetingLines.js and pickGreeting.js (+ test).

Phase 2.5 — Course model with meetings (frontend only; no Supabase calls yet):
  Why: real SEMO sections have several meetings, TBA/online meetings, and date ranges. Every UI phase after this
  builds on the course shape, so change it before Phases 3–6 instead of reworking them later.

  Target shape (camelCase on the frontend; Phase 9 maps DB rows to it):
    course  = { id, courseCode, title, credits, semester, sectionId: null|number, crn: null|string, meetings: [meeting] }
    meeting = { id, days: '135', startTime: '09:00'|null, endTime: '10:00'|null, location: string|null,
                startDate: '2027-01-19'|null, endDate: '2027-05-14'|null, type: string|null }
    days keeps the existing Sunday=0 digit string so getCourseDays-style parsing still works.
    A course may have zero meetings (fully asynchronous).

  Task 2.5.1 CREATE features/schedule/courseModel.js:
    - isScheduledMeeting(meeting): has >= 1 valid day AND valid start < end.
    - isMeetingOnDate(meeting, date): weekday matches AND date within [startDate, endDate] when those are set
      (missing bounds = open-ended). Uses a local toISODate(date) helper (see gotcha: no toISOString).
    - dateRangesOverlap(a, b): open-ended when a bound is missing.
    - normalizeCourse(raw): accepts the legacy flat shape { days, startTime, endTime, location } and returns the
      meetings shape (so any leftover call site or saved state still works); passes the new shape through.
    - MOCK_COURSES moved here from SchedulePage.jsx, in the new shape. Add one realistic SEMO-style example:
      CS101 "Intro to Computer Program & AI" with a Thursday 09:30–10:45 lecture in "Dempster Hall 026" plus an
      online meeting (days '', times null, location 'WEB'), both Jan 19–May 14, 2027. Label mocks clearly as
      sample data in a comment (CLAUDE.md: never present invented data as official).
    - CREATE courseModel.test.js (expected / edge / failure cases for each function).
  Task 2.5.2 MODIFY features/schedule/scheduleStats.js to work per meeting:
    - getCourseDays(meeting) unchanged in behavior (it already reads `.days`); rename the param in docs.
    - getSemesterSummary: weeklyMinutes = sum over scheduled meetings of duration × day count; credits and
      classCount stay per course.
    - getNextClass(courses, now): only meetings where isMeetingOnDate(meeting, now); returns
      { course, meeting, minutesUntil }.
    - findConflicts: compare scheduled meetings of DIFFERENT courses; overlap needs a shared weekday, overlapping
      times AND overlapping date ranges. Still one entry per course pair: { a, b, days } (days merged, sorted).
    - Update scheduleStats.test.js: keep every existing case (convert fixtures to the new shape) and add:
      unscheduled meeting ignored; same-course meetings never conflict; non-overlapping date ranges don't conflict;
      getNextClass ignores a meeting whose date range has ended.
  Task 2.5.3 MODIFY features/greeting/pickGreeting.js: detectContexts uses meetings (noClassesToday = no meeting
    on today's date via isMeetingOnDate). classSoon unchanged in shape ({ course, minutes }). Update its tests' fixtures.
  Task 2.5.4 MODIFY components/calendar/CalendarGrid.jsx: build events per DATE COLUMN from meetings
    (isMeetingOnDate(meeting, date)) instead of per weekday, so date ranges are respected.
    layoutOverlappingCourses works on { course, meeting, start, end } events. getEarliestMeetingStart uses meetings.
    Event keys become `${course.id}-${meeting.id}-${dateKey}`. Keep the data-testid/data-* attributes.
    Watch the 500-line limit; move pure helpers (layoutOverlappingCourses, getEarliestMeetingStart) to
    features/schedule/calendarLayout.js with a test if it grows past ~450 lines.
  Task 2.5.5 MODIFY components/calendar/CalendarEvent.jsx: take { course, meeting }; times come from the meeting.
  Task 2.5.6 MODIFY components/calendar/Calendar.jsx: below the toolbar, show an "Online / no set time" row
    listing courses that have unscheduled meetings (chip: code + "Online" or "Time TBA"), hidden when empty.
    Clicking a chip opens CourseDetails.
  Task 2.5.7 MODIFY components/courses/AddClassModal.jsx (minimal, Phase 6.1 restyles it): output the new shape
    with one meeting. Add a "No set time (online)" checkbox; when checked, days/times are not required and the
    meeting is saved with days '' and null times. Keep every existing validation message and rule otherwise.
  Task 2.5.8 MODIFY components/courses/CourseDetails.jsx (minimal, Phase 6.2 restyles it): list every meeting
    (days, 12h time range via formatTimeRange12h, location, date range); unscheduled meetings say "Online / no set time".
  Task 2.5.9 MODIFY pages/SchedulePage.jsx: import MOCK_COURSES; handleAddClass stores normalized courses.
  Validation: grep shows no remaining `course.startTime`, `course.endTime`, `course.days` outside normalizeCourse;
    lint, build, npm test pass; dev server shows CS101 on Thursdays Jan–May 2027 only and in the Online row.

Phase 3 — Greeting + summary:
  Task 3.1 CREATE hooks/useNow.js: useState(new Date()), setInterval aligned to the next minute boundary, cleanup.
  Task 3.2 CREATE hooks/useGreeting.js:
    - Inputs: { firstName, courses, now }.
    - Storage keys: 'certpath.greeting.pinned' (sessionStorage: { id }), 'certpath.greeting.lastId' (localStorage),
      'certpath.greeting.seen' (localStorage flag for firstLogin).
    - On first mount: read pinned; if missing -> detectContexts + pickGreeting({ lastId }) -> write pinned + lastId; set seen.
    - Each render: live = pickLiveGreeting(contexts); line = live ?? pinnedLine; return fillTemplate(line, ...).
      If fillTemplate returns null (missing data), fall back to pinnedLine.
    - Export resetGreeting(): clears pinned. Subscribe to supabase.auth.onAuthStateChange and clear pinned on SIGNED_OUT only.
      Guard: if supabase client is not configured, skip subscription without throwing.
    - All storage access in try/catch.
  Task 3.3 CREATE components/dashboard/Greeting.jsx: <h1 className="text-large-title"> headline, <p className="text-body text-label-secondary"> subtitle,
    animate-greeting-in on mount. Truncate gracefully on 320px (headline wraps to max 2 lines, no overflow).
  Task 3.4 CREATE components/dashboard/SemesterSummary.jsx: three big tabular numbers (credits / classes / hours per week)
    + ProgressRing for credits vs 15-credit target (label "of 15" — keep the target a named constant) + "Next up" row
    from getNextClass (course code/title + the meeting's time and location; hidden when null). Empty state: "No classes yet" + Add class button (calls same handler as FAB).
  Task 3.5 MODIFY pages/SchedulePage.jsx: replace the hardcoded header with <Greeting firstName={null} ...> (TODO comment:
    wired to getFirstName(session.user) in Task 8.5E.3); keep SemesterSelector on the right on ≥sm; add SemesterSummary.
    Compute semesterName for CourseDetails.

Phase 4 — Shared UI primitives + motion:
  Task 4.1 CREATE components/ui/Sheet.jsx: props { isOpen, onClose, labelledBy, children }.
    Mobile: bottom sheet, grabber bar, sheet-up/down animations, drag-down-to-dismiss via pointer events (threshold 80px).
    Desktop (md+): centered, pop-in. Backdrop fade. Escape closes; focus trap; restore focus; body scroll lock;
    stays mounted until exit animation ends.
  Task 4.2 MODIFY AddSemesterModal, AddClassModal, CourseDetails to use Sheet (delete the duplicated overlay markup).
  Task 4.3 CREATE components/ui/SegmentedControl.jsx (sliding pill via absolutely positioned indicator + transform);
    use in CalendarViewSwitcher and AddClassModal tabs. Keep role/aria semantics already present.
  Task 4.4 CREATE components/ui/ConfirmSheet.jsx: title, message, destructive button, cancel.

Phase 5 — Calendar details:
  Task 5.1 CREATE calendar/NowIndicator.jsx: absolute red line + 8px dot in today's column, top = minutesToPixels(now - START_HOUR*60);
    hidden outside START_HOUR..END_HOUR. Uses useNow. Render inside today's day column in CalendarGrid.
  Task 5.2 MODIFY CalendarGrid.jsx header: weekday (caption, label-secondary) above a large day number; today's number in a filled
    accent circle (white text). Remove the "Time" header text (keep the empty sticky cell). Hour labels aligned to grid lines
    (translateY(-50%)), first label hidden to avoid clipping.
  Task 5.3 Dim weekend columns (Sat/Sun) that have no events: bg-surface-raised.
  Task 5.4 MODIFY CalendarEvent.jsx: remove border + Clock icon, keep 3px left bar, bolder code, formatTimeRange12h,
    selected = shadow-md + scale-[1.02] instead of ring. Conflict prop -> red left bar + subtle hatched background.
  Task 5.5 MODIFY Calendar.jsx: compute findConflicts(semesterCourses) (meeting- and date-aware since Phase 2.5);
    pass conflicting course ids down; show a "1 conflict" danger chip
    in the toolbar when > 0. Restyle "Today" button with tokens.
  Task 5.6 MODIFY useCalendarState.js COURSE_COLORS: drop the border-* classes (left bar only), keep the 7 hues; add dark-mode-safe
    variants (e.g. bg-sky-100 dark:bg-sky-500/20 text-sky-950 dark:text-sky-100) — or tokenize; agent's choice, but must pass contrast.
    DONE in Phase 5 except the dark variants: they are deferred to Task 7.3, because Tailwind's `dark:` follows the
    OS setting immediately and would show pale text on the still-light page until Phase 7 lands.

Phase 6 — Screen restyles:
  Task 6.1 AddClassModal: iOS grouped rows (card with dividers): [Code | Title | Credits], [Days], [Start | End], [Location].
    Labels left, inputs right-aligned, borderless inside the group. Meetings are a repeatable group
    (days + start/end + location) with "+ Add another meeting time" and a remove button per meeting; keep the
    "No set time (online)" option from Task 2.5.7. Validate each meeting independently. Day chips: round, single letters M T W T F S S ordered Mon→Sun
    (still storing Sunday=0 digits). Inline per-field errors (keep validation rules identical; tests unaffected). Mark optional
    fields "Optional" instead of asterisks on required ones. Quick presets row: "MWF · 50 min", "TTh · 75 min" filling days + end time
    from start time.
  Task 6.2 CourseDetails: hero header tinted with the course color (code large, title, 12h time chips), one grouped list
    (one row per meeting with days, time, location and date range; then Credits / Semester name; CRN and section
    when the course came from the catalog). Footer: "Remove class" as danger text button -> ConfirmSheet -> onDelete.
    (The ConfirmSheet flow already exists since Phase 4; 6.2 only restyles the trigger.)
  Task 6.3 CertificationsPage: hero line "{n} certifications match your path"; per-card provider monogram tile with a stable
    hue derived from provider name (no real logos); ProgressRing readiness = related courses planned / total related courses;
    hide or disable "View details" (it has no handler) — disabled with "Coming soon" tooltip. Keep the Demo notice.
  Task 6.4 BottomNav: iOS tab bar — icon above label, active = accent color (no pill), translucent bg-surface/80 + backdrop-blur,
    hairline top border, safe-area padding kept.
  Task 6.5 Replace the sidebar with a top bar (decided 2026-11-12: three nav items don't justify a sidebar,
    and removing it gives the desktop calendar ~200px more width).
    (Updated 2026-11-12 after Phase 6: the TopBar shows on all sizes; below md it has only the logo and avatar,
    and pages no longer render their own ProfileMenu.)
    CREATE components/layout/TopBar.jsx (md+ only):
      - h-14, sticky top-0, bg-surface/80 + backdrop-blur, hairline border-b border-line.
      - Left: GraduationCap tile + "CertPath" (text-headline). NOT an <h1>: the page's own title (the greeting on
        Schedule, "Certifications") must be the only h1. Today Sidebar.jsx also renders an h1, so pages have two. Center: SegmentedControl (from Task 4.3) with
        Schedule | Certifications, driven by react-router (useLocation + useNavigate; or render NavLink items
        styled as segments — links must stay real links for middle-click/new tab). Right: <ProfileMenu />.
      - <nav aria-label="Main navigation"> wraps the section control; active item gets aria-current="page".
    CREATE components/layout/ProfileMenu.jsx:
      - Props: { firstName = null, avatarUrl = null }. Round 32px button: avatarUrl image, else first initial on
        accent-soft, else lucide User icon. aria-label "Profile menu", aria-haspopup="menu", aria-expanded.
      - Dropdown (bg-elevated, rounded-card, shadow-lg, animate-pop-in, right-aligned): Profile, Settings, Sign out.
        Until auth exists all three are disabled with "Coming soon" text; Sign out will later call supabase.auth.signOut().
      - role="menu"/"menuitem", Escape and outside click close it, focus returns to the button.
    MODIFY components/layout/AppLayout.jsx: drop the flex-row/sidebar layout and isSidebarCollapsed state;
      render TopBar when !isMobile, then <main>, then BottomNav when isMobile (column layout on every size).
    MODIFY pages/SchedulePage.jsx and pages/CertificationsPage.jsx: render <ProfileMenu /> in the header's top-right,
      md:hidden (mobile only; desktop gets it from TopBar). Mobile bottom tabs stay Schedule + Certifications — no Profile tab.
    DELETE components/layout/Sidebar.jsx after grep confirms nothing imports it.
    Check the floating add button and SemesterSelector menu still layer correctly under the sticky top bar (z-index).
  Task 6.6 FloatingAddButton: single tap opens Add Class directly (remove the one-item speed dial and text-shadow label).
    Keep aria-label "Add class", pressable, shadow-lg.
  Task 6.7 SemesterSelector: tokens; credits pill replaced (credits now live in SemesterSummary) — remove the duplicate pill.

Phase 7 — Dark mode:
  Task 7.1 Override :root vars under @media (prefers-color-scheme: dark): canvas #000, surface #1c1c1e, surface-raised #2c2c2e,
    grouped #000, separator rgb(255 255 255/.1), label #f5f5f7, secondary #a1a1a6, fill rgb(255 255 255/.08), accent #7d7dff.
    Set color-scheme: light dark.
  Task 7.2 Check every screen in dark mode; fix any leftover literal colors (grep gate).
  Task 7.3 Add dark variants to COURSE_COLORS in hooks/useCalendarState.js (moved here from Task 5.6), e.g.
    `dark:bg-sky-500/20 dark:text-sky-100`; check text contrast on every hue and on the conflict hatch.
  Task 7.4 Add this as a setting the user can enable in  settings
  

Phase 8 — Docs + tracking:
  Task 8.1 UPDATE .claude/context/TASK.md: add this task under "Discovered During Work" (2026-11-12) and record out-of-scope items.
  Task 8.2 UPDATE README.md: `npm test` script; Inter font note.
  Task 8.3 Document the greeting system (where lines live, tone rules, how resetGreeting must be called from the login flow)
    in a short comment block at the top of greetingLines.js and a section in docs/ if a frontend doc exists.

Phase 8.5 — Auth (email + password, Google, Microsoft) and onboarding
  Moved out of Phase 9 (was 9C) at the user's request, 2026-11-12, and extended with OAuth and onboarding.
  Runs before Phase 9: Phase 9's plan tables and RLS assume a signed-in user. Develop against the local stack;
  ask before changing the cloud project (dashboard provider settings, `db push`).

  Prerequisites the user must provide (code can't do these; ask before 8.5D):
    - Google: a Google Cloud OAuth client (Web application). Authorized redirect URIs:
      `http://localhost:54321/auth/v1/callback` (local; see the Microsoft note on `localhost`) and
      `https://<project-ref>.supabase.co/auth/v1/callback` (cloud); JavaScript origin `http://localhost:5173`.
      Scopes openid, email, profile. Client secret goes in an env var, never in git.
    - Microsoft (Supabase provider name `azure`; replaces Apple at the user's request, 2026-11-12): a free app
      registration in Microsoft Entra ID (Azure portal -> App registrations). Supported account types: "Accounts in any
      organizational directory and personal Microsoft accounts" (tenant URL https://login.microsoftonline.com/common),
      so school Microsoft 365 accounts and Outlook/Hotmail accounts both work. Web redirect URIs:
      `http://localhost:54321/auth/v1/callback` and `https://<project-ref>.supabase.co/auth/v1/callback`.
      Microsoft rejects `127.0.0.1` redirect hosts, so set `[api] external_url = "http://localhost:54321"` locally.
      Add the optional claims `email` + `xms_edov` (ID token) and `xms_edov` (access token) in the manifest, as
      Supabase recommends against unverified-domain email spoofing. The client secret has an expiry date you choose
      (max 24 months in the portal) — use its *Value*, not the Secret ID, and add a TASK.md reminder to rotate it.
      Some universities block user consent to third-party apps; those students see an "admin approval" screen
      and can still use Google or email. Nothing to fix in code.
    - Until a provider is configured its button is hidden (see 8.5B.1), so email + password can ship first.

  Open decisions (defaults below; confirm with the user before executing 8.5E):
    - Onboarding fields: first name (required), school, major, career goal. Default: only first name is required;
      the rest have "Skip for now" and can be edited later in Profile.
    - School list: only "Southeast Missouri State University" (the one catalog we have) plus "Other" with free text.
      Never list other schools as supported.
    - Career goals (drives certification recommendations later): Software development, Cloud, Cybersecurity,
      Data and AI, Networking and IT support, Not sure yet.

  8.5A — Client + auth service
  Task 8.5A.1 MODIFY lib/supabaseClient.js: throw a clear error naming the missing VITE_ variable(s);
      createClient(..., { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true } }).
      (SPA: the PKCE verifier lives in localStorage; the @supabase/ssr cookie caveats in the docs don't apply.)
  Task 8.5A.2 CREATE services/authService.js: signUp({ email, password, firstName }) with options.data.first_name and
      emailRedirectTo `${origin}/auth/callback`; signInWithPassword; signInWithProvider('google' | 'azure') ->
      signInWithOAuth({ provider, options: { redirectTo: `${origin}/auth/callback`, scopes: provider === 'azure' ? 'email' : undefined } })
      (Supabase requires Azure to return an email); signOut;
      requestPasswordReset (redirectTo `${origin}/update-password`); updatePassword; onAuthChange.
      Return { data, error }; map errors to friendly text in one place (mapAuthError + tests): bad credentials ->
      "Email or password is incorrect" (never reveal whether an email exists), weak password, rate limit,
      provider cancelled ("Sign-in was cancelled"), network.
  Task 8.5A.3 CREATE features/auth/AuthProvider.jsx (+ hooks/useAuth.js): getSession on mount, onAuthStateChange,
      expose { session, user, profile, loading, refreshProfile }. PASSWORD_RECOVERY -> /update-password.
      SIGNED_OUT -> resetGreeting() and clear profile. Never rotate the greeting on SIGNED_IN (fires on recovery/refocus).

  8.5B — Screens
  Task 8.5B.1 CREATE components/auth/ProviderButtons.jsx: "Continue with Google" and "Continue with Microsoft", above
      the email form with an "or" divider. Follow each brand's button rules (Google: white/dark-neutral button with the
      multicolour "G"; Microsoft: light or dark button with the four-square logo, "Sign in with Microsoft"-style label,
      Segoe UI-like font is fine with Inter). Logos as inline
      SVG — real brand marks are required here (this is the one exception to the "no real logos" rule).
      Show only providers listed in VITE_AUTH_PROVIDERS (e.g. "google,azure"); empty -> no buttons, no divider.
      Disable both and show a spinner on the tapped one while redirecting.
  Task 8.5B.2 CREATE pages SignInPage, SignUpPage, ForgotPasswordPage, UpdatePasswordPage (moved from 9C.4):
      large title, grouped rows, a quirky line on sign-in. Sign up: first name, email, password >= 8 chars with
      show/hide toggle, "Check your email" state when no session comes back (email confirmation on). Correct
      autocomplete attributes (email, current-password, new-password, given-name). Don't log tokens or passwords.
  Task 8.5B.3 CREATE pages/AuthCallbackPage.jsx (/auth/callback): waits for the session from the URL code, then
      resetGreeting() (this IS an explicit sign-in) and routes to /onboarding or the remembered path. Error in the
      URL (?error=access_denied, expired link) -> back to /sign-in with a friendly message. Spinner, no flash.
  Task 8.5B.4 Email sign-in calls resetGreeting() after signInWithPassword succeeds (moved from 9C.6).

  8.5C — Routing
  Task 8.5C.1 CREATE features/auth/RequireAuth.jsx (-> /sign-in, remembers the intended path) and
      features/auth/RequireOnboarding.jsx (signed in but profile.onboarded_at is null -> /onboarding).
  Task 8.5C.2 MODIFY App.jsx: AuthProvider around everything; public /sign-in, /sign-up, /forgot-password,
      /update-password, /auth/callback; /onboarding behind RequireAuth only; AppLayout routes behind both guards.
      Signed-in users visiting /sign-in go to /. Loading state while the session resolves (no sign-in flash).
  Task 8.5C.3 MODIFY supabase/config.toml (moved from 9C.7): site_url "http://localhost:5173";
      additional_redirect_urls "http://localhost:5173/auth/callback", "http://localhost:5173/update-password";
      [auth.external.google] enabled, client_id, secret = "env(SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_SECRET)";
      [auth.external.azure] the same pattern with env(SUPABASE_AUTH_EXTERNAL_AZURE_SECRET) and
      url = "https://login.microsoftonline.com/common"; [api] external_url = "http://localhost:54321" (Microsoft rejects 127.0.0.1).
      Tell the user which URLs and provider keys to set in the cloud dashboard (Authentication -> URL Configuration
      and -> Providers); that can't be done from code.

  8.5D — Profiles table + RLS
  Task 8.5D.1 CREATE migration <ts>_profiles.sql:
      profiles(id uuid PK REFERENCES auth.users ON DELETE CASCADE,
               first_name text NOT NULL CHECK (length(btrim(first_name)) BETWEEN 1 AND 40),
               school text NULL CHECK (school IS NULL OR length(btrim(school)) BETWEEN 1 AND 120),
               major text NULL CHECK (major IS NULL OR length(btrim(major)) BETWEEN 1 AND 80),
               career_goal text NULL CHECK (career_goal IN ('software','cloud','security','data_ai','networking','unsure')),
               onboarded_at timestamptz NULL, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now())
      RLS: SELECT / INSERT / UPDATE TO authenticated with id = (select auth.uid()); no DELETE policy (the row goes
      when the auth user is deleted). The client creates its own row during onboarding — no SECURITY DEFINER trigger.
  Task 8.5D.2 CREATE supabase/tests/database/profiles_rls.test.sql (pgTAP): user B can't read/update A's profile;
      B can't insert a row with id = A; anon reads 0 rows; bad career_goal / blank first_name are rejected.
  Task 8.5D.3 `npx supabase db reset` then `npx supabase test db` — must pass.

  8.5E — Onboarding
  Task 8.5E.1 CREATE services/profileService.js (getProfile, upsertProfile) and features/onboarding/onboardingForm.js
      (validation + options + tests: expected / edge / failure).
  Task 8.5E.2 CREATE pages/OnboardingPage.jsx: short steps with a progress indicator and Back:
        1. "What should we call you?" — prefilled from getFirstName(user). Required: Google or Microsoft may not send a
           usable name.
        2. School  3. Major  4. Career goal — each with "Skip for now".
      Finishing sets onboarded_at and lands on Schedule; the firstLogin greeting ("Welcome aboard, {name}") shows.
      Same visual system as the Add class sheet; works at 320px and in dark mode.
  Task 8.5E.3 MODIFY pickGreeting.getFirstName(user, profile): profile.first_name first, then user_metadata
      (update its tests). SchedulePage passes it; ProfileMenu shows the initial and enables Sign out (-> /sign-in).
  Task 8.5E.4 ProfileMenu "Profile" opens a sheet to edit the onboarding answers (reuses onboardingForm.js).

  8.5F — Validate + docs
  Task 8.5F.1 Vitest: authService error mapping, onboardingForm, getFirstName. Browser suite against the local stack:
      sign up -> confirm via Mailpit -> onboarding -> Schedule shows the name; skip steps; sign out/in (new greeting);
      wrong password message; signed-out deep link -> /sign-in -> back; signed-in /sign-in -> /; callback error;
      provider buttons hidden when VITE_AUTH_PROVIDERS is empty. Google end to end once the user supplies a client;
      Microsoft end to end locally once the user supplies an app registration (a personal account and, if possible,
      a SEMO school account to check the admin-consent case). axe contrast in light + dark on every new screen.
  Task 8.5F.2 UPDATE README (auth setup, VITE_AUTH_PROVIDERS, provider secrets as env vars, Microsoft client-secret expiry),
      add frontend/.env.example, update TASK.md (tick the Authentication items actually verified).

  8.5G — Redesign after user review (2026-11-12, done)
  Microsoft sign-in removed for now (Google is set up on the cloud project). Signed-out flow rebuilt:
  /welcome (one "Get started" button, "Already have an account? Sign in" under it) -> /get-started (the four
  questions first, then "Save your plan": Google or email + password, "Check your inbox" with resend) ->
  answers kept as a localStorage draft and saved by /onboarding once signed in. /onboarding still asks the
  questions when there's no draft. /sign-up redirects to /get-started; signed-out guards go to /welcome.
  New shared UI in components/flow/ (full-screen steps with Back + progress bar, 56px fields, option cards,
  pinned bottom button); sign-in and password screens use it too.

Phase 9 — Real data: catalog normalization, student plans, catalog search (auth moved to Phase 8.5)
  Run the sub-phases in order and validate after each. Ask the user before anything touches the CLOUD project
  (`npx supabase db push`, running the importer without --dry-run): CLAUDE.md says never change production
  schemas without reviewing the migration. Develop against the local stack (`npx supabase start`, needs Docker running).

  9A — Normalize catalog meetings (backend + migration)
  Task 9A.1 UPDATE backend/requirements.txt: re-save as UTF-8, add pytest. Install into backend/.venv.
  Task 9A.2 CREATE backend/app/services/meeting_parser.py (+ backend/app/__init__.py, backend/app/services/__init__.py):
      parse_time_range("9:30 am - 10:45 am") -> ("09:30", "10:45");  "TBA" / "" / None -> (None, None)
      parse_days("MWF") -> [1, 3, 5];  "MTWRFSU" -> [0..6] sorted;  "" -> [];  unknown letter -> ValueError
      parse_date_range("Jan 19, 2027 - May 14, 2027") -> (date(2027,1,19), date(2027,5,14));  blank -> (None, None)
      parse_meeting(raw) -> dict with the original text fields plus start_time, end_time, day_numbers, start_date, end_date
      Raise ValueError with the offending value on malformed input (no silent guessing). end <= start -> ValueError.
  Task 9A.3 CREATE backend/tests/conftest.py (adds backend/ to sys.path) and backend/tests/test_meeting_parser.py:
      every format in "SEMO data formats" above, plus noon/midnight, "12:00 pm", malformed strings, reversed ranges.
  Task 9A.4 MODIFY backend/scripts/import_semo_courses.py: call parse_meeting for each meeting (import it after
      inserting the backend dir into sys.path); report parse errors with record/meeting index, as it does today.
  Task 9A.5 CREATE migration <ts>_normalize_section_meetings.sql:
      ALTER TABLE public.section_meetings
        ADD COLUMN start_time time, ADD COLUMN end_time time,
        ADD COLUMN day_numbers smallint[] NOT NULL DEFAULT '{}',
        ADD COLUMN start_date date, ADD COLUMN end_date date,
        ADD CONSTRAINT section_meetings_time_pair CHECK ((start_time IS NULL) = (end_time IS NULL)),
        ADD CONSTRAINT section_meetings_time_order CHECK (start_time IS NULL OR start_time < end_time),
        ADD CONSTRAINT section_meetings_date_order CHECK (start_date IS NULL OR end_date IS NULL OR start_date <= end_date),
        ADD CONSTRAINT section_meetings_days_valid CHECK (day_numbers <@ ARRAY[0,1,2,3,4,5,6]::smallint[]);
      Keep the original TEXT columns (traceability back to the source).
      CREATE OR REPLACE FUNCTION public.import_semo_catalog to also insert the new fields from each meeting
      object (NULLIF(...,'')::time, ::date, and a jsonb array -> smallint[] conversion). Keep every existing
      validation, the SECURITY DEFINER + search_path = '' setup, and the REVOKE/GRANT lines.
  Task 9A.6 Re-import locally: `npx supabase db reset`, then run the importer against the LOCAL stack for each
      data/*.json (point SUPABASE_URL/SERVICE_ROLE_KEY at the local values printed by `npx supabase status`).
      Spot-check: SELECT count(*) FILTER (WHERE start_time IS NULL) ... matches the number of TBA meetings.

  9B — Student plan tables + RLS
  Task 9B.1 CREATE migration <ts>_student_plans.sql:
      semesters(id bigint identity PK, user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users ON DELETE CASCADE,
                name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 40), term_code text NULL,
                created_at timestamptz DEFAULT now(), UNIQUE (user_id, name))
      planned_courses(id bigint identity PK, user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users ON DELETE CASCADE,
                semester_id bigint NOT NULL REFERENCES semesters ON DELETE CASCADE,
                section_id bigint NULL REFERENCES public.course_sections,   -- set when added from the catalog
                course_code text NOT NULL CHECK (course_code ~ '^[A-Z]{2}[0-9]{3}$'),
                title text NOT NULL, credits numeric(4,1) CHECK (credits >= 0),
                status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'completed')),
                created_at timestamptz DEFAULT now(), UNIQUE (semester_id, course_code))
      planned_meetings(id bigint identity PK, user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users ON DELETE CASCADE,
                planned_course_id bigint NOT NULL REFERENCES planned_courses ON DELETE CASCADE,
                day_numbers smallint[] NOT NULL DEFAULT '{}', start_time time, end_time time, location text,
                start_date date, end_date date, meeting_type text, + the same CHECKs as 9A.5)
      planned_meetings is ONLY for manually entered courses. Catalog-sourced courses read their meetings from
      section_meetings through section_id (no copying catalog data — CLAUDE.md "avoid duplicating data").
      Indexes: semesters(user_id), planned_courses(semester_id), planned_courses(user_id), planned_meetings(planned_course_id).
      RLS on all three; for each table separate SELECT / INSERT / UPDATE / DELETE policies TO authenticated:
        USING (user_id = (select auth.uid()))  WITH CHECK (user_id = (select auth.uid()))
      plus, on INSERT/UPDATE of planned_courses: EXISTS (select 1 from public.semesters s where s.id = semester_id
        and s.user_id = (select auth.uid())); same parent check for planned_meetings -> planned_courses.
      Do NOT add the seven-course limit or a "conflicts block saving" rule (open decisions in TASK.md).
  Task 9B.2 CREATE supabase/tests/database/student_plans_rls.test.sql (pgTAP):
      create two users in auth.users; as user A (set local role authenticated + request.jwt.claims sub) insert a
      semester/course/meeting; as user B assert: SELECT returns 0 rows for A's data, UPDATE/DELETE affect 0 rows,
      INSERT of a planned_course into A's semester_id throws (RLS violation); as anon: SELECT returns 0 rows;
      user A can read the catalog; anon cannot.
  Task 9B.3 `npx supabase db reset` then `npx supabase test db` — must pass.

  9C — Auth: moved to Phase 8.5 (email + password, Google, Microsoft, onboarding). Phase 9 starts after it is verified.

  9D — Persist semesters and planned courses
  Task 9D.1 CREATE features/schedule/mappers.js (+ tests): plannedCourseFromRows(row, sectionMeetings|plannedMeetings)
      -> frontend course shape (day_numbers [1,3] -> days '13'; time '09:30:00' -> '09:30'; dates as ISO strings);
      plannedMeetingToRow(meeting) for inserts. Tests cover TBA meetings, catalog vs manual courses, bad rows.
  Task 9D.2 CREATE services/semesterService.js and services/plannedCourseService.js (list/create/delete; select
      planned_courses with planned_meetings(*) and course_sections(crn, section, section_meetings(*)) embedded).
      Return { data, error } consistently; map Postgres unique violations (23505) to friendly messages
      ("This course is already in this semester", "This semester already exists").
  Task 9D.3 CREATE hooks/useSemesters.js and hooks/usePlannedCourses.js with loading / error / empty states.
  Task 9D.4 MODIFY pages/SchedulePage.jsx: replace MOCK_COURSES and local semester state with the hooks. Empty state:
      no semesters -> prompt to create the first one. Keep MOCK_COURSES only for tests/dev fixtures.
  Task 9D.5 MODIFY AddSemesterModal: optional "Link to SEMO term" select listing distinct term_codes present in
      course_sections, labelled from meeting start dates (see gotcha). Required for catalog search in that semester.

  9E — Catalog search
  Task 9E.1 CREATE services/catalogService.js searchCatalog({ termCode, query, limit = 20 }):
      courses + course_sections!inner(id, crn, section, credit_hours, term_code, section_meetings(*)),
      .eq('course_sections.term_code', termCode), .or(course_code.ilike / title.ilike) on the SANITIZED query.
      Queries shorter than 2 characters return [] without a request.
  Task 9E.2 CREATE hooks/useCatalogSearch.js: 250 ms debounce, ignores stale responses (request id), loading/error/empty.
  Task 9E.3 CREATE components/courses/CatalogSearch.jsx and MODIFY AddClassModal to use it in the Search tab
      (default tab once a semester has a term_code; disabled with an explanation otherwise):
      results grouped by course, each section shows CRN, section, credits and its meetings (12h times, days,
      "Online / no set time"). "Add" inserts a planned_course with section_id. Warn (don't block) when the section
      conflicts with the plan, using findConflicts. Note under the results:
      "From SEMO's public class schedule. Adding a section plans it here only — it does not register you,
      and seats aren't guaranteed."
  Task 9E.4 Only add a pg_trgm index if search is measurably slow on the real data (CLAUDE.md: indexes only when
      justified by actual queries).

  Status (2026-11-13): 9A, 9B, 9D, 9E and 9F done. Verified on the local stack, then (with the user's approval)
  both migrations pushed to the cloud project and all four SEMO files re-imported there (165 sections, 208
  meetings, 105 with no set time = 105 TBA). Left over: Phase 10.

  9F — Docs + tracking
  Task 9F.1 UPDATE README.md: local Supabase workflow (start, reset, test db), importer usage, required env vars
      (frontend VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY; backend SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).
      Add frontend/.env.example and .env.example without real values.
  Task 9F.2 UPDATE TASK.md: tick the Semester Management, Manual Course Management, Scheduling and
      Catalog items this phase completes (only the ones verified); record anything left over.
  Task 9F.3 Document the data model (tables, RLS rules, catalog vs planned data) in .claude/context/architecture.md
      (create it if still missing — it is listed as missing in TASK.md).

Phase 10 — Follow-ups not done in Phase 9 (added 2026-11-13)
  The tables and RLS already allow everything below (UPDATE/DELETE policies exist and are pgTAP-tested);
  these are UI + service work plus tests. Same rules as before: local stack first, ask before cloud changes.

  10A — Edit a saved course
  Task 10A.1 services/plannedCourseService.js: updateManualCourse(id, course) — update planned_courses
      (code, title, credits) and replace its planned_meetings (delete then insert; if the insert fails, restore
      the previous meetings and return the error, as addManualCourse does for partial saves).
      For catalog courses only credits/status are editable (meetings come from the section); offer
      "Change section" later, not now.
  Task 10A.2 Reuse AddClassModal's manual form for editing: classForm.js gets courseToForm(course) (+ tests:
      online meetings, multiple meetings, dates); the sheet title becomes "Edit class", button "Save changes".
      Duplicate check must ignore the course being edited.
  Task 10A.3 CourseDetails: "Edit" button for manual courses (hidden or credits-only for catalog courses).
      usePlannedCourses gets update(); the calendar and summary refresh in place.
  Task 10A.4 Tests: Vitest for courseToForm + mapping round trip; browser: edit time -> calendar block moves,
      edit code to an existing one -> "This course is already in this semester", offline -> form kept.

  10B — Rename and delete a semester
  Task 10B.1 semesterService: renameSemester(id, name) (deleteSemester exists). useSemesters gets rename()/remove().
  Task 10B.2 SemesterSelector: a "Manage semesters" item (or a ... button per semester) opening a sheet with
      rename, change/unlink SEMO term (updateSemesterTerm exists) and "Delete semester".
  Task 10B.3 Delete goes through ConfirmSheet: "Delete Spring 2027? Its N classes will be removed too." (rows
      cascade in the database). After deleting, select the newest remaining semester or show the
      "Set up your first semester" state.
  Task 10B.4 Tests: browser — rename (duplicate name blocked), delete with classes (DB rows gone), delete the last
      semester -> empty state; RLS for rename/delete is already covered by pgTAP.

  10C — Completed courses (status = 'completed')
  Task 10C.0 Decide first (open item in TASK.md: "Decide how completed courses are tracked"): per course toggle
      vs marking a whole past semester complete; whether completed courses still appear on the calendar.
      Ask the user before building.
  Task 10C.1 planned_courses.status already allows 'planned' | 'completed'. Add setCourseStatus(id, status) to the
      service, a "Mark as completed" control in CourseDetails, and a visual state (e.g. a check badge, muted block).
  Task 10C.2 Feed completed courses into CertificationsPage readiness instead of the mock coursesTaken list
      (only once course-to-certification mappings exist; TASK.md Phase 4).
  Task 10C.3 Tests: mapper/status unit tests; browser toggle persists across reloads.

  10D — Project context
  Task 10D.1 CREATE .claude/context/requirements.md (CLAUDE.md says to read it before new features; it has never
      existed). Draft from CLAUDE.md "Project Overview" + "Course Scheduling Rules", TASK.md's open decisions,
      and what is now built; mark undecided items as open. Have the user review it.
```

### Integration points
```yaml
AUTH (Phase 8.5):
  - Login form: after successful supabase.auth.signInWithPassword -> resetGreeting()
  - OAuth: /auth/callback page -> resetGreeting() once the session from the redirect is ready
  - SchedulePage: firstName = getFirstName(user, profile)
  - Sign-up form: supabase.auth.signUp({ email, password, options: { data: { first_name } } })
  - profiles table (8.5D) holds first_name, school, major, career_goal, onboarded_at; getFirstName reads it first.
DATABASE (Phase 9A/9B): two new migrations (normalize_section_meetings, student_plans) + pgTAP RLS tests.
  Local stack first; cloud `db push` only after the user reviews the migrations.
BACKEND (Phase 9A): meeting_parser.py used by the existing importer script. No new FastAPI endpoints —
  the browser reads Supabase directly under RLS (PLANNING.md).
CONFIG: credit target is a constant in SemesterSummary.jsx; supabase/config.toml URLs + providers (8.5C.3); VITE_AUTH_PROVIDERS;
  .env.example files (9F.1).
```

---

## Validation Loop

### Level 1 — after every phase (PowerShell, repo root)
```powershell
cd frontend; npm run lint; npm run build; cd ..
```

### Level 2 — unit tests (after Phase 2 onward)
```powershell
cd frontend; npm test; cd ..
```
Required cases (expected / edge / failure for each module):
```js
// pickGreeting.test.js
// - returns a POOL line when no pinned context is active (random stubbed to 0)
// - context priority: firstLogin beats lateNight; lateNight beats monday
// - never returns lastId when another candidate exists; returns it if it's the only candidate
// - random() === 0.9999 and 1 do not index out of bounds
// - fillTemplate with name "Humphrey" -> "Look who's back, Humphrey"; with null -> greetingAnon
// - fillTemplate for classSoon without course -> null (caller falls back)
// - every line: unique id, greeting contains {name}, greetingAnon has no "{", headline template <= 30 chars excl. {name}
// - getFirstName: first_name wins; full_name "  Ada   Lovelace " -> "Ada"; only email -> null; null user -> null; 40-char name capped at 24
// - detectContexts: 23:30 -> lateNight; 06:00 -> earlyMorning; course in 20 min -> classSoon with minutes 20; in 31 min -> null; started 5 min ago -> null
//
// time.test.js
// - "09:00" -> "9 AM", "10:30" -> "10:30 AM", "12:00" -> "12 PM", "00:15" -> "12:15 AM", "24:00"/"9:00"/"" -> ""
// - range same meridiem "9–10 AM"; cross meridiem "11:30 AM – 12:45 PM"
//
// scheduleStats.test.js
// - summary of the two mock courses: credits 6, classes 2, weeklyMinutes 60*3 + 75*2 = 330
// - credits null counted as 0; invalid times skipped
// - findConflicts: overlap same day -> 1; same time different days -> 0; back-to-back -> 0; three-way overlap -> 3 pairs
// - getNextClass: picks earliest upcoming today; none left today -> null
```

Phase 2.5 adds courseModel.test.js and extends scheduleStats/pickGreeting tests (see Task 2.5.1–2.5.3).

### Level 2b — Phase 9 (backend + database)
```powershell
# Meeting parser (after Task 9A.1 installs pytest)
backend\.venv\Scripts\python.exe -m pytest backend\tests -v

# Importer still validates every data file without touching a database
foreach ($f in Get-ChildItem data\semo_schedule_*.json) {
  backend\.venv\Scripts\python.exe backend\scripts\import_semo_courses.py $f.FullName --term 202720 --dry-run
}

# Local database: apply all migrations from scratch, then run pgTAP RLS tests (Docker must be running)
npx supabase start
npx supabase db reset
npx supabase test db
```

### Level 3 — manual / visual
```powershell
cd frontend; npm run dev
```
- Check widths 320, 390, 768, 1280 in light and dark (DevTools device toolbar + "Emulate prefers-color-scheme").
- Greeting: reload in the same tab → same greeting. Open a new tab/window (new session) → different greeting, never the previous id.
  Clear localStorage → first-login line appears once.
- Set system clock / stub to 23:30 → late-night line. Add a class starting in 10 min today → "Heads up" overrides.
- Add two overlapping classes → conflict chip + red event bars + "Uh oh" greeting.
- Open/close every sheet: animates in and out; Escape closes; focus returns to trigger; drag down dismisses on mobile.
- Remove a class → confirm sheet → class gone. Cancel → class stays.
- Desktop: no sidebar; top bar segments switch routes, the active segment matches the URL (including on reload
  and back/forward), and the calendar spans the full width. Profile menu opens, closes on Escape/outside click.
- Mobile: no top bar; avatar sits in each page header; bottom tabs unchanged.
- Phase 2.5: scroll to Jan 2027 — CS101's lecture shows on Thursdays only between Jan 19 and May 14, and CS101
  appears in the "Online / no set time" row. Add a manual online course; it appears in that row, not on the grid.
- Phase 8.5 (local stack): sign up -> confirm -> onboarding (first name shows in the greeting), sign out, sign in again
  (new greeting), forgot/update password via the local Mailpit inbox from `npx supabase status`. Continue with Google
  (local, once a client exists); Continue with Microsoft (personal account; school account if available). Skip onboarding steps; edit them from Profile.
- Phase 9 (local stack):
  Create a semester linked to term 202720, search "CS 155" and "computer", add a section, reload — it persists.
  Sign in as a second user in a private window — the first user's semesters and courses are not visible.
  Visit /certifications while signed out — redirected to /sign-in, then back after signing in.
- DevTools "Emulate prefers-reduced-motion: reduce" → no animations.
- No console errors or warnings.

### Grep gates (must return nothing)
```powershell
cd frontend
Select-String -Path src\**\*.jsx -Pattern 'bg-white|#fff|#f6f6fd|#fafafb|#f3f3f5|#3a3a3c|text-red-600|text-\[9px\]|text-\[10px\]'
Select-String -Path src\**\*.jsx -Pattern 'dangerouslySetInnerHTML'
cd ..
```

## Final validation checklist
- [ ] Lint, build, tests pass
- [ ] Grep gates clean
- [ ] All Level 3 checks done; results noted in TASK.md
- [ ] No file over 500 lines (`CalendarGrid.jsx`, `AddClassModal.jsx` especially)
- [ ] TASK.md and README updated; out-of-scope items recorded

## Anti-Patterns to Avoid
- ❌ Adding Framer Motion or a component library — CSS transitions are enough.
- ❌ Picking the greeting during render (it will flicker under StrictMode) — init once, pin in storage.
- ❌ Rotating on Supabase SIGNED_IN events.
- ❌ Using the email prefix as a name.
- ❌ Changing AddClassModal validation rules while restyling.
- ❌ Introducing `dark:` variants everywhere instead of token overrides.
- ❌ Real provider logos on the Certifications page.
- ❌ Putting Google/Microsoft client secrets in frontend env files or git — they belong in Supabase
  provider settings / server env vars only.
- ❌ Assuming OAuth gives a first name (Microsoft and Google can omit it) — onboarding asks for it.
- ❌ Listing schools other than SEMO as supported in onboarding.
- ❌ Reading `course.startTime` / `course.days` after Phase 2.5 — times live on meetings.
- ❌ Parsing "9:30 am - 10:45 am" in the browser — the importer stores structured columns (Phase 9A).
- ❌ Copying catalog meetings into planned_meetings for catalog-sourced courses.
- ❌ Using the service_role key, or a FastAPI proxy, for ordinary student reads/writes.
- ❌ Editing an already-applied migration, or pushing to the cloud project without the user's review.
- ❌ Saying a section is "open" or "available" — the catalog doesn't tell us that.

---

**Confidence score: 7/10** for Phases 2.5–8 in one pass. The logic and tests are straightforward; the risk is breadth
(many visual files) and the Sheet drag/focus behavior. Mitigation: phases are independently shippable — stop and validate after each.

**Phase 8.5: 6/10.** Code is routine; the risk is provider setup only the user can do (Google client, Microsoft
app registration and its secret expiry, universities that block third-party consent). Email + password ships first.

**Phase 9: 6/10.** It touches two migrations, RLS and a Python parser. The biggest risks are environment ones:
Docker/local Supabase not running, email confirmation settings, and cloud dashboard URL configuration that only
the user can change. Each sub-phase (9A–9F) has its own validation gate; run them one at a time.

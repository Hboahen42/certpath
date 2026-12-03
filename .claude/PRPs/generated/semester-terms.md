name: "Structured Semesters: season + year, automatic SEMO term link, real dates, date ordering"
description: |
  Replace free-text semester names with a season + year picker, link new semesters to the matching
  SEMO catalog term automatically, give every semester reliable dates (catalog term dates when linked,
  season months otherwise), order semesters by date everywhere, and convert existing data safely.
  Feature request: .claude/features/semester-terms.md

## Purpose
Give an implementation agent everything needed to ship this in one pass, with a validation gate after
each phase. Every file referenced below was read while writing this PRP (2026-12-02).

## Core Principles
1. **Context is King**: snippets below are copied from the real code; follow them.
2. **Validation Loops**: lint + Jest after every frontend task; pgTAP after the migration.
3. **Information Dense**: reuse `semesterManager.js`, `mappers.js`, `useMenuButton`, `Sheet`,
   `SegmentedControl`, `ConfirmSheet`, `mapPlanError`. No new dependencies.
4. **Progressive Success**: database first, then pure logic + tests, then data layer, then UI.
5. **Global rules**: follow `CLAUDE.md` (JS/JSX only, Tailwind, files < 500 lines, business logic out
   of components, RLS on student tables, migrations only through new files, never push to the cloud
   project without the user reviewing the migration).

---

## Goal
1. "Add semester" asks for a **season** (Spring / Summer / Fall) and a **year** (previous year through
   3 years ahead). The name is generated ("Fall 2027"); there is no free-text name field.
2. If the SEMO catalog has that term, the new semester is linked to it (`term_code`) automatically.
   If not, it's created unlinked; the existing one-tap "Link term" prompt in Add class → Search catalog
   links it once the term is loaded.
3. Each semester has a date range: the linked catalog term's real dates (`first_start` → `last_end`),
   else the season's standard months (Spring Jan–May, Summer Jun–Jul, Fall Aug–Dec). Students never
   type a date range.
4. The semester menu, the calendar's previous/next arrows and the default selection all use date order.
   With nothing remembered, the page opens on the semester covering today, else the next upcoming one,
   else the most recent past one.
5. One semester per term per student, enforced by the database.
6. Existing semesters whose names contain a season + year are converted; others ("My plan") are kept
   as legacy semesters, listed last, with a "Set term" action.
7. Manually added classes whose dates fall outside the semester get a warning (never a block).
8. "Delete <semester>" (added 2026-12-02) keeps working.

## Why
- Today the menu is in creation order (`listSemesters()` → `.order('created_at')`), so Spring 2027 can
  appear above Fall 2026, and the default is the most recently *created* semester
  (`SchedulePage.jsx`: `semesters.at(-1)?.id`).
- Free-text names break dates: "My plan" can't be ordered, gets no previous/next arrows, and the
  calendar can't auto-switch to it (`semesterDateRange` returns null).
- Students can link the wrong term (a Fall semester to Spring 2027's term); the app has to detect it
  afterwards (`termMatchesSemester`, `TermMismatchNotice` in `CatalogSearch.jsx`). Picking a season +
  year and auto-linking prevents that.
- `catalog_terms()` already returns real dates (`first_start`, `last_end`) that the app discards.

## What

### User-visible behavior
- **Add semester sheet**: a season `SegmentedControl` (Spring / Summer / Fall), a Year `<select>`, and a
  status line under them that updates as the student picks:
  - term in catalog: "SEMO's Fall 2027 class schedule is in CertPath. It will be linked so you can
    search it." (show section count if handy)
  - not in catalog: "SEMO's Fall 2027 schedule isn't in CertPath yet. You can add classes by hand
    now and link the term later."
  - catalog terms failed to load: "Couldn't check SEMO's schedule. You can link the term later from
    Add class."
  - duplicate: error "You already have Fall 2027." (button disabled or error on submit)
  Default selection when the sheet opens: the next season that the student doesn't have yet, starting
  from the upcoming one (e.g. on 2026-12-02 → Spring 2027 if they don't have it).
- **Semester menu**: semesters in date order; legacy semesters (no season) after them, in creation
  order, with a muted "No term" caption in place of the credits or next to them.
- **Legacy semester selected**: a small notice above the summary (same visual family as the existing
  `pageError` banner but neutral, not danger): "My plan has no term, so it can't be placed on the
  calendar's timeline. **Set term**". Set term opens the same sheet in edit mode (title
  "Set term for My plan", button "Save"); saving renames it to "Fall 2027" and links the catalog term
  if available.
- **Add class (manual)**: if the class's Starts on / Ends on dates fall outside the semester, show a
  warning hint under the dates (not an error, form still submits): linked → "SEMO's Fall 2027 runs
  Aug 24 – Dec 11. These dates are outside it."; unlinked → "Fall 2027 usually runs Aug – Dec. These
  dates are outside it." Catalog search needs no warning: a linked term's sections are inside its own
  range by definition (`first_start`/`last_end` are the min/max of its meetings).

### Success Criteria
- [ ] New migration adds `season`, `year`, constraints, unique index, converts existing rows; old
      migrations untouched.
- [ ] pgTAP: new `supabase/tests/database/semester_terms.test.sql` passes, existing
      `student_plans_rls.test.sql` and `profiles_rls.test.sql` still pass.
- [ ] Add semester creates "Fall 2027" with `season='Fall'`, `year=2027`, and `term_code` set when the
      catalog has that term.
- [ ] Menu, arrows and default selection follow date order; legacy semesters last.
- [ ] Duplicate term rejected in the form and (if bypassed) by the database with a friendly message.
- [ ] Legacy semester can be converted with Set term.
- [ ] Manual class with out-of-range dates shows the warning and still saves.
- [ ] Delete semester still works; after deleting the selected one the default-selection rule picks
      the next semester.
- [ ] `npm run lint` (0 errors), `npm test`, `npm run build` all pass in `frontend/`.
- [ ] TASK.md, architecture.md (semesters columns) and README (if it describes adding semesters) updated.

## All Needed Context

### Documentation & References
```yaml
- docfile: CLAUDE.md
  why: project rules (JS only, RLS, migrations, tests: expected/edge/failure, no cloud changes unreviewed)
- docfile: .claude/context/PLANNING.md
  why: architecture + conventions
- docfile: .claude/context/architecture.md
  why: data model section to update with the new columns
- docfile: .claude/context/TASK.md
  why: add/track this task; note "Discovered During Work" items about .env.local pointing at the CLOUD project
  note: CLAUDE.md mentions .claude/context/requirements.md but that file does NOT exist; don't go looking for it.

- file: supabase/migrations/20261113061000_student_plans.sql
  why: semesters table, `semesters_name_length` check, unique index `semesters_user_name_key`
       on (user_id, lower(btrim(name))), RLS policies (select/insert/update/delete own rows). New columns
       are covered by these row policies and the existing table grants; no policy changes needed.
- file: supabase/migrations/20261113060000_normalize_section_meetings.sql
  why: `public.catalog_terms()` returns (term_code text, typical_start date, first_start date,
       last_end date, sections bigint), ordered term_code desc, executable by `authenticated` only.
- file: supabase/tests/database/student_plans_rls.test.sql
  why: pgTAP style to mirror (begin; plan(N); auth.users inserts as postgres; `set local role
       authenticated`; `set_config('request.jwt.claims', ...)`; throws_ok with SQLSTATE; results_eq for
       "0 rows affected" RLS checks; finish(); rollback). It inserts semesters with only `name`
       ('Spring 2099', 'spring 2099', '   ', 'Bad term') — those must keep behaving the same.

- file: frontend/src/features/schedule/semesterManager.js
  why: home for all new pure logic. Existing: MAX_COURSES_PER_SEMESTER, isSemesterFull,
       parseSemesterName (regex /\b(spring|summer|fall|autumn)\s+(\d{4})\b/i, autumn→Fall),
       termMatchesSemester, deleteSemesterMessage, termMismatchError, SEASON_MONTHS
       ({ Spring: [0,4], Summer: [5,6], Fall: [7,11] }), endOfDay, semesterDateRange,
       findSemesterForRange, datedSemesters (private), getAdjacentSemesters, findUpcomingSemester.
- file: frontend/tests/features/schedule/semesterManager.test.js
  why: test style (imports from '@jest/globals', small fixtures); extend it.
- file: frontend/src/features/schedule/mappers.js
  why: semesterFromRow ({ id, name, termCode }), termLabel (month → season; NOTE 2027-05-31 → "Spring
       2027"), catalogTermsFromRows ({ termCode, label, sections }).
- file: frontend/tests/features/schedule/mappers.test.js
  why: `semesterFromRow` and `catalogTermsFromRows` tests use toEqual on exact objects; update them for
       the new fields (behavior change, legitimate).
- file: frontend/src/features/schedule/planErrors.js
  why: mapPlanError maps 23505 by constraint name (semesters_user_name_key → 'This semester already exists').
- file: frontend/src/services/semesterService.js
  why: `run()` wrapper → { data, error }, never throws; COLUMNS = 'id, name, term_code, created_at';
       createSemester, updateSemesterTerm, deleteSemester, listCatalogTerms.
- file: frontend/src/hooks/useSemesters.js
  why: create / setTerm / remove update local state on success; keyed by user + reload count.
- file: frontend/src/hooks/useCatalogTerms.js
  why: lazy fetch when `enabled` turns true, cached for the hook's lifetime; status idle|loading|ready|error.
- file: frontend/src/pages/SchedulePage.jsx
  why: selection logic (readSelectedSemester / rememberSelectedSemester in localStorage, fallback
       `semesters.at(-1)`), handlers, modals, ConfirmSheet for delete, pageError banner markup.
- file: frontend/src/components/semesters/AddSemesterModal.jsx
  why: current form to replace (Sheet, app-label/app-field/app-button-* classes, role="alert" error box,
       isSaving + Loader2 spinner, onAdd returns { error }).
- file: frontend/src/components/semesters/SemesterSelector.jsx
  why: menu rows (Check icon, name, "N cr"), Add + Delete items; item count passed to useMenuButton.
- file: frontend/src/components/ui/SegmentedControl.jsx
  why: season picker: options [{ id, label }], value, onChange, ariaLabel, variant 'buttons' (aria-pressed).
- file: frontend/src/components/courses/CatalogSearch.jsx
  why: LinkTermPrompt filters terms with termMatchesSemester(term, semester.name) and links in one tap;
       TermMismatchNotice for wrongly linked semesters. Keeps working because names stay "Season YYYY".
- file: frontend/src/components/courses/AddClassModal.jsx
  why: manual form; "Class dates" group (lines ~198-231) with `dates-error` / `dates-hint` paragraphs —
       put the out-of-range warning there. Props: semester, existingCourses, onLinkTerm.
- file: frontend/src/components/calendar/Calendar.jsx
  why: consumes `semesters` and calls semesterDateRange / getAdjacentSemesters / findSemesterForRange /
       findUpcomingSemester. It needs NO code change if the semesters it receives carry the new fields.
- file: frontend/src/features/schedule/calendarLayout.js
  why: getSemesterSpan(courses) (fallback range from class dates), getSemesterJumpTarget(courses, today, range).
- file: frontend/src/features/schedule/courseModel.js
  why: private `parseISODate` (local-time Date from "YYYY-MM-DD"), exported `toISODate`; reuse instead of `new Date(iso)`.

- url: https://supabase.com/docs/guides/deployment/database-migrations
  why: migration workflow; `supabase migration new`, `supabase migration up`, `supabase db push`
- url: https://supabase.com/docs/guides/local-development/testing/overview
  why: `supabase test db` (pgTAP)
- url: https://pgtap.org/documentation.html
  section: throws_ok, lives_ok, results_eq, has_column, col_is_null
- url: https://www.postgresql.org/docs/current/functions-matching.html#FUNCTIONS-POSIX-REGEXP
  section: regexp_match with flags 'i'; ARE word boundaries \m and \M
- url: https://www.postgresql.org/docs/current/ddl-constraints.html
  section: check constraints, unique indexes (NULLs are distinct by default, so legacy rows with
           NULL season/year never collide)
- url: https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/
  why: semester menu stays a valid menu button (menuitemradio + menuitem)
```

### Current codebase tree (relevant parts)
```text
frontend/src/
  components/
    calendar/Calendar.jsx, CalendarGrid.jsx, CalendarEvent.jsx, compactLayout.js
    courses/AddClassModal.jsx, CatalogSearch.jsx, CourseDetails.jsx, MeetingFields.jsx
    semesters/AddSemesterModal.jsx, SemesterSelector.jsx
    ui/ConfirmSheet.jsx, SegmentedControl.jsx, Sheet.jsx
  features/schedule/semesterManager.js, mappers.js, planErrors.js, calendarLayout.js, courseModel.js, classForm.js
  hooks/useSemesters.js, usePlannedCourses.js, useCatalogTerms.js, useMenuButton.js
  pages/SchedulePage.jsx
  services/semesterService.js, plannedCourseService.js, catalogService.js
frontend/tests/features/schedule/semesterManager.test.js, mappers.test.js, ...
supabase/migrations/2026103119..._initial_schema.sql ... 20261113061000_student_plans.sql (latest)
supabase/tests/database/student_plans_rls.test.sql, profiles_rls.test.sql
```

### Desired changes (files added / modified)
```text
supabase/migrations/20261202120000_semester_terms.sql        NEW  columns, backfill, constraints, index
supabase/tests/database/semester_terms.test.sql               NEW  pgTAP for the new rules
frontend/src/features/schedule/semesterManager.js             MOD  season/term helpers, ordering, default pick, ranges
frontend/src/features/schedule/mappers.js                     MOD  season/year on semesters; term dates
frontend/src/features/schedule/planErrors.js                  MOD  duplicate-term message
frontend/src/features/schedule/courseModel.js                 MOD  export parseISODate (reuse, no 3rd copy)
frontend/src/services/semesterService.js                      MOD  columns, create by season/year, assign term
frontend/src/hooks/useSemesters.js                            MOD  create signature, assignTerm
frontend/src/components/semesters/AddSemesterModal.jsx       MOD  season + year picker, catalog status, edit mode
frontend/src/components/semesters/SemesterSelector.jsx        MOD  "No term" caption for legacy rows
frontend/src/components/courses/AddClassModal.jsx             MOD  out-of-range dates warning
frontend/src/pages/SchedulePage.jsx                           MOD  terms, ordering, default pick, legacy notice
frontend/tests/features/schedule/semesterManager.test.js      MOD  new tests
frontend/tests/features/schedule/mappers.test.js              MOD  updated expectations
.claude/context/TASK.md, .claude/context/architecture.md, README.md (if relevant)   MOD
```

### Known Gotchas & Quirks
```text
# CRITICAL (deploy order): frontend/.env.local points at the CLOUD Supabase project (TASK.md, Discovered
#   2026-11-12). Once semesterService selects `season, year`, the app breaks against any database that
#   hasn't run the new migration (PostgREST 42703 "column does not exist"). Develop/verify against the
#   LOCAL stack. Do NOT run `supabase db push`; the user must review the migration and push it before
#   (or together with) deploying the frontend. Say so in the final report.
# CRITICAL: never edit applied migrations; add a new file. Latest existing: 20261113061000_student_plans.sql.
# CRITICAL: Date parsing. `new Date('2027-01-19')` is UTC midnight → previous day in US time zones.
#   Use courseModel's parseISODate (export it) which builds a local Date.
# termLabel quirk: label comes from the most common start date and May → Spring, so a summer term
#   starting 2027-05-31 is labelled "Spring 2027". Two catalog terms can share a label. When several
#   terms match a season + year, pick the one with the most sections (deterministic), and don't change
#   termLabel in this PRP (out of scope; record it under Discovered During Work).
# Terms without dates are labelled "Term 202810" and never match a season + year → treated as "not in catalog".
# Term codes: only 202720 = Spring 2027 is confirmed (scraper fixtures). Do NOT derive season/year from
#   the code digits; always go through the label.
# The `name` column stays (display everywhere: menu, calendar buttons, CourseDetails, LinkTermPrompt,
#   TermMismatchNotice, delete confirmation). For converted/new rows it is exactly `${season} ${year}`,
#   enforced by a check constraint, so termMatchesSemester(term, semester.name) keeps working unchanged.
# Unique indexes: keep `semesters_user_name_key`. A duplicate "Fall 2027" insert will usually violate
#   it before the new term index; map BOTH to the same friendly message.
# useCatalogTerms caches per hook instance; SchedulePage and AddSemesterModal each fetch once. Fine.
#   Catalog terms failing to load must never break the page: fall back to season months.
# Calendar.jsx reads semester ranges only through semesterDateRange(semester, courses). Put the new
#   range logic there and pass enriched semester objects; don't add props to Calendar.
# useMenuButton item count: SemesterSelector passes semesters.length + (canDelete ? 2 : 1). Keep in sync
#   if items change.
# ConfirmSheet / Sheet keep content mounted during the exit animation; keep data around after closing
#   (see the delete-semester state in SchedulePage: { isOpen, id, name, classCount }).
# React Compiler lint (eslint-plugin-react-hooks v7) flags setState in effects and ref reads in render;
#   derive values during render / useMemo like the existing code does.
# ESLint: `npm run lint` lints frontend/coverage too and reports 1 known warning there; 0 errors is the bar.
# Tests must import describe/it/expect from '@jest/globals' (ESLint no-undef otherwise).
# Jest runs in a node environment with testMatch tests/**/*.test.js: no React component tests exist and
#   React Testing Library is NOT installed. Put logic in pure functions and test those.
```

## Implementation Blueprint

### Data model
```sql
-- supabase/migrations/20261202120000_semester_terms.sql
-- Structured semesters (PRP semester-terms): season + year per semester, one semester per term per
-- student. `name` stays for display and is kept equal to "<Season> <year>" whenever a term is set.
-- Semesters whose names have no season + year ("My plan") stay as they are (season/year null).

alter table public.semesters
  add column season text constraint semesters_season_valid check (season in ('Spring', 'Summer', 'Fall')),
  add column year smallint constraint semesters_year_range check (year between 2000 and 2100),
  add constraint semesters_term_pair check ((season is null) = (year is null));

-- Convert existing rows: "Fall 2026", "fall 2026 (draft)", "Autumn 2026" -> Fall / 2026.
-- If a student has several rows for the same term, only one is converted (the one already named
-- exactly "<Season> <year>", else the oldest); the others stay legacy so nothing is lost.
with parsed as (
  select id, user_id, name, created_at,
         regexp_match(name, '\m(spring|summer|fall|autumn)\s+([0-9]{4})\M', 'i') as m
  from public.semesters
), candidates as (
  select id, user_id, name, created_at,
         case lower(m[1]) when 'spring' then 'Spring' when 'summer' then 'Summer' else 'Fall' end as season,
         m[2]::int as year
  from parsed
  where m is not null and m[2]::int between 2000 and 2100
), ranked as (
  select *, row_number() over (
    partition by user_id, season, year
    order by (lower(btrim(name)) = lower(season || ' ' || year::text)) desc, created_at, id
  ) as rn
  from candidates
)
update public.semesters s
set season = r.season, year = r.year, name = r.season || ' ' || r.year::text
from ranked r
where s.id = r.id and r.rn = 1;
-- Renaming is safe against semesters_user_name_key: a row already named exactly "<Season> <year>" is
-- always the one picked (rn = 1), so no other row of that student can hold that name.

alter table public.semesters
  add constraint semesters_name_matches_term check (season is null or name = season || ' ' || year::text);

create unique index semesters_user_term_key on public.semesters (user_id, season, year);
```
No RLS or grant changes: the existing row policies cover new columns, and `authenticated` already has
select/insert/update/delete on the table.

Frontend shapes:
```js
// semesterFromRow(row) -> { id, name, termCode, season, year }   season: 'Spring'|'Summer'|'Fall'|null, year: number|null
// catalogTermsFromRows(rows) -> [{ termCode, label, sections, firstStart, lastEnd }]  ISO "YYYY-MM-DD" or null
// withTermDates(semesters, terms) -> semesters with { termStart, termEnd } (ISO or null) added
```

### Tasks (in order)

```yaml
Task 0 - Track:
  MODIFY .claude/context/TASK.md:
    - Add under "Phase 2 / Semester Management": "Structured semesters (season + year, auto term link,
      date order) — PRP semester-terms, 2026-12-02", status in progress.

Task 1 - Migration:
  CREATE supabase/migrations/20261202120000_semester_terms.sql (SQL above, verbatim unless a test proves it wrong).
  RUN (local stack must be running; Docker):
    npx supabase start
    npx supabase migration up          # applies pending migrations to the LOCAL db without wiping it
  VERIFY: the pgTAP tests in Task 2, plus the backfill check query under "Level 2b".
  DO NOT: supabase db push / link / anything touching the cloud project.

Task 2 - pgTAP:
  CREATE supabase/tests/database/semester_terms.test.sql (mirror student_plans_rls.test.sql structure).
  RUN: npx supabase test db   (all files must pass, including the two existing ones)

Task 3 - Pure logic + tests (no UI yet):
  MODIFY frontend/src/features/schedule/courseModel.js: export parseISODate (keep the same implementation).
  MODIFY frontend/src/features/schedule/mappers.js: semesterFromRow, catalogTermsFromRows (+ tests).
  MODIFY frontend/src/features/schedule/semesterManager.js: add helpers listed in pseudocode (+ tests).
  MODIFY frontend/src/features/schedule/planErrors.js: duplicate term message (+ test in mappers.test.js,
    where mapPlanError is already tested).
  RUN: cd frontend; npm test; npm run lint

Task 4 - Data layer:
  MODIFY frontend/src/services/semesterService.js:
    - COLUMNS = 'id, name, term_code, season, year, created_at'
    - createSemester({ season, year, termCode = null }) inserts { name: semesterName(season, year), season, year, term_code }
    - NEW assignSemesterTerm(id, { season, year, termCode = null }) updates name + season + year + term_code together
      (all four in ONE update, or the name check constraint fails)
    - keep updateSemesterTerm (link/unlink only) and deleteSemester as they are
  MODIFY frontend/src/hooks/useSemesters.js:
    - create(fields) now takes { season, year, termCode }
    - NEW assignTerm(id, fields) -> replaces the semester in state on success (same pattern as setTerm)
    - update the JSDoc return list

Task 5 - Add semester sheet:
  MODIFY frontend/src/components/semesters/AddSemesterModal.jsx (keep under ~200 lines):
    - props: isOpen, onClose, onSave ({ season, year, termCode }) => Promise<{ error }>,
      existingSemesters, semester = null (edit mode for a legacy semester), today
    - state: season, year (initialised from suggestNextSemester(existingSemesters, today) when the sheet opens),
      error, isSaving
    - useCatalogTerms(isOpen); term = findCatalogTerm(terms, season, year)
    - SegmentedControl ariaLabel="Season" options SEMESTER_SEASONS.map(s => ({ id: s, label: s }))
    - <label htmlFor="semester-year" className="app-label">Year</label> + <select className="app-field">
      over semesterYearOptions(today)
    - status line (aria-live="polite") per "User-visible behavior"
    - submit: if hasSemesterForTerm(existingSemesters, season, year, semester?.id) -> error
      `You already have ${semesterName(season, year)}.`; else onSave({ season, year, termCode: term?.termCode ?? null })
    - title "Add semester" / `Set term for ${semester.name}`; submit label "Add" / "Save"
    - reset state when reopened (see Gotcha: initialise in the render-phase "isOpen changed" pattern or
      give the sheet a `key` from the page, like AddClassModal's addClassKey)
  NOTE: remove the free-text name input and the old name/term mismatch check (impossible now).

Task 6 - Semester menu:
  MODIFY frontend/src/components/semesters/SemesterSelector.jsx:
    - For a semester with season == null, show "No term" (text-caption text-ink-muted) instead of "N cr"
      only when it has 0 credits, otherwise show both ("No term · 3 cr"). Keep it simple; no new items.
    - Order is decided by the page (props arrive sorted); do not sort here.

Task 7 - Schedule page:
  MODIFY frontend/src/pages/SchedulePage.jsx:
    - const { terms } = useCatalogTerms(plan.status === 'ready')
    - const semesters = useMemo(() => orderSemesters(withTermDates(plan.semesters, terms), courses), [...])
      (rename the destructured `semesters` from plan so every consumer gets the enriched, ordered list:
       Greeting trailing selector, Calendar, AddSemesterModal existingSemesters, delete handlers)
    - selectedSemester = semesters.some(s => s.id === chosenSemester) ? chosenSemester
                         : pickDefaultSemester(semesters, courses, now)
    - handleAddSemester({ season, year, termCode }) -> plan.create(...) (same error mapping/selection as today)
    - legacy edit: state `termTarget` (semester or null); notice when currentSemester && currentSemester.season == null;
      AddSemesterModal in edit mode -> plan.assignTerm(termTarget.id, fields)
    - semesterRange for AddClassModal: useMemo(() => semesterDateRange(currentSemester, semesterCourses), ...)
      and isTermLinkedRange = Boolean(currentSemester?.termStart)
    - keep file < 500 lines (it's ~275 now). If the legacy notice grows, extract
      components/semesters/LegacySemesterNotice.jsx.

Task 8 - Add class warning:
  MODIFY frontend/src/components/courses/AddClassModal.jsx:
    - new optional props semesterRange = null, semesterName (or use semester.name), rangeFromCatalog = false
    - const outside = classDatesOutsideRange({ startDate: form.startDate, endDate: form.endDate }, semesterRange)
    - when !errors.dates && outside: render a warning <p id="dates-warning" className="px-1 text-footnote text-warning?">
      CHECK which tokens exist in frontend/src/index.css (grep "--color-") before picking a class; if there's
      no warning token use text-ink-muted with an AlertTriangle icon. Point aria-describedby at it.
    - Message via semesterManager: datesOutsideMessage(semesterName, range, rangeFromCatalog)
    - Never add the warning to `errors` (it must not block submit).

Task 9 - Docs + tracking:
  MODIFY .claude/context/architecture.md (semesters columns + "one semester per term" rule),
  README.md if it documents adding semesters, TASK.md (mark done only after all gates pass; add
  Discovered During Work: termLabel May→Spring ambiguity; cloud migration push pending user review).
```

### Pseudocode (semesterManager.js additions)
```js
export const SEMESTER_SEASONS = ['Spring', 'Summer', 'Fall']
export const semesterName = (season, year) => `${season} ${year}`

// { season, year } from the columns, else parsed from the name (legacy rows), else null.
export function semesterTerm(semester) {
  if (semester?.season && semester?.year) return { season: semester.season, year: semester.year }
  return parseSemesterName(semester?.name)
}

// Years for the picker: previous year .. +3, as numbers, ascending.
export function semesterYearOptions(today) { const y = today.getFullYear(); return [y - 1, y, y + 1, y + 2, y + 3] }

// The catalog term for a season + year: label match via parseSemesterName(term.label); several matches
// (termLabel May→Spring quirk) -> most sections; none -> null.
export function findCatalogTerm(terms, season, year) { ... }

// True when another semester (not exceptId) already covers this season + year (columns or parsed name).
export function hasSemesterForTerm(semesters, season, year, exceptId = null) { ... }

// The first season AFTER today's season that the student doesn't have yet, walking forward
// (Spring -> Summer -> Fall -> next Spring) up to the last year in semesterYearOptions; if all are taken,
// the season after today's. Season of a date: Jan–May Spring, Jun–Jul Summer, Aug–Dec Fall
// (SEASON_MONTHS). On 2026-12-02 (Fall 2026) with nothing planned -> Spring 2027. -> { season, year }
export function suggestNextSemester(semesters, today) { ... }

// Adds termStart / termEnd from the linked catalog term (firstStart / lastEnd) when found.
export function withTermDates(semesters, terms) {
  const byCode = new Map((terms ?? []).map(t => [t.termCode, t]))
  return semesters.map(s => {
    const term = s.termCode ? byCode.get(s.termCode) : null
    return term?.firstStart && term?.lastEnd ? { ...s, termStart: term.firstStart, termEnd: term.lastEnd } : s
  })
}

// UPDATED priority: 1) termStart/termEnd (catalog)  2) semesterTerm(semester) season months
//                   3) class span (unchanged)        else null
export function semesterDateRange(semester, semesterCourses = []) {
  if (semester?.termStart && semester?.termEnd) {
    return { start: parseISODate(semester.termStart), end: endOfDay(parseISODate(semester.termEnd)) }
  }
  const term = semesterTerm(semester)
  ... existing season-month and class-span code, using `term` instead of parseSemesterName(name)
}
// CAUTION: a linked term whose label doesn't match the semester (legacy mismatch) still gets the
// catalog dates; that's acceptable — TermMismatchNotice already tells the student to unlink it.

// Dated semesters by start date, then undated (legacy without class dates) in their original order.
export function orderSemesters(semesters, courses) { reuse datedSemesters(); append the rest }

// Covering today -> soonest upcoming (start > today) -> latest past (max end) -> last undated -> null.
export function pickDefaultSemester(semesters, courses, today) { ... }

// Whether a class's optional dates fall outside a range. Only dates that are set are checked:
// start < range.start or end > range.end (compare as local dates). No range or no dates -> false.
export function classDatesOutsideRange({ startDate, endDate }, range) { ... }

export function datesOutsideMessage(name, range, fromCatalog) {
  // fromCatalog: `SEMO's ${name} runs Aug 24 – Dec 11. These dates are outside it.`
  // else:        `${name} usually runs Aug – Dec. These dates are outside it.`
  // format with toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) / { month: 'short' }
}
```

### Integration Points
```yaml
DATABASE:
  - migration: supabase/migrations/20261202120000_semester_terms.sql (local only; user pushes to cloud after review)
  - index: semesters_user_term_key on (user_id, season, year)
ERRORS (planErrors.js, code 23505):
  - /semesters_user_term_key|semesters_user_name_key/ -> 'You already have this semester'
  - grep frontend/tests for 'This semester already exists'; if a test asserts it, update it to the new wording
ERRORS (23514):
  - /semesters_(season_valid|year_range|term_pair|name_matches_term)/ -> 'Pick a season and year for this semester'
CONFIG: none
ROUTES / BACKEND: none (frontend talks to Supabase directly; backend/ untouched)
```

## Validation Loop

Commands are PowerShell from the repository root.

### Level 1: Syntax & style
```powershell
cd frontend; npm run lint; cd ..
# Expected: 0 errors. 1 known warning in frontend/coverage/ (TASK.md) is acceptable.
```

### Level 2: Unit tests (Jest, frontend/tests/)
Add to `frontend/tests/features/schedule/semesterManager.test.js` (import from '@jest/globals'):
```js
// expected use
findCatalogTerm([{ termCode: '202740', label: 'Fall 2027', sections: 300 }], 'Fall', 2027).termCode === '202740'
orderSemesters([spring2027, fall2026, myPlan], []) -> [fall2026, spring2027, myPlan]
pickDefaultSemester([fall2026, spring2027], [], new Date(2026, 11, 2)) -> fall2026.id   // covers today
semesterDateRange({ termStart: '2027-01-19', termEnd: '2027-05-14' }) -> Jan 19 00:00 local .. May 14 23:59:59.999 local
withTermDates([{ id: 1, termCode: '202720' }], [{ termCode: '202720', firstStart: '2027-01-19', lastEnd: '2027-05-14' }])
// edge cases
findCatalogTerm with two "Spring 2027" terms -> the one with more sections
findCatalogTerm with 'Term 202810' only -> null
pickDefaultSemester when all past -> latest past; when only legacy undated -> last legacy; [] -> null
pickDefaultSemester on 2026-12-20 between Fall 2026 (ends Dec 31) ... and a date in a gap (e.g. 2027-08-01 with
  only Spring/Fall 2027 linked ranges) -> next upcoming
semesterYearOptions(new Date(2026, 11, 2)) -> [2025, 2026, 2027, 2028, 2029]
suggestNextSemester([], new Date(2026, 11, 2)) -> { season: 'Spring', year: 2027 }
suggestNextSemester([spring2027], new Date(2026, 11, 2)) -> { season: 'Summer', year: 2027 }
classDatesOutsideRange({ startDate: '', endDate: '' }, range) -> false
classDatesOutsideRange({ startDate: '2027-01-10' }, springRange) -> true
semesterTerm({ name: 'fall 2026 (draft)' }) -> { season: 'Fall', year: 2026 }   // legacy parse
// failure / bad input
findCatalogTerm(null, 'Fall', 2027) -> null
orderSemesters([], []) -> []; semesterDateRange(null) -> null; withTermDates(semesters, undefined) -> semesters unchanged
hasSemesterForTerm([fall2026], 'Fall', 2026, fall2026.id) -> false (editing itself)
```
Update `frontend/tests/features/schedule/mappers.test.js`:
```js
semesterFromRow({ id: 3, name: 'Spring 2027', term_code: '202720', season: 'Spring', year: 2027 })
  -> { id: 3, name: 'Spring 2027', termCode: '202720', season: 'Spring', year: 2027 }
semesterFromRow({ id: 3, name: 'Fall' }) -> { ..., season: null, year: null }
catalogTermsFromRows rows with first_start / last_end -> firstStart / lastEnd; missing -> null
mapPlanError({ code: '23505', message: 'duplicate key value violates unique constraint "semesters_user_term_key"' })
  -> 'You already have this semester'
```
```powershell
cd frontend; npm test; cd ..
# If failing: read the error, fix the code (never weaken a test to pass).
```

### Level 2b: Database tests (pgTAP)
`supabase/tests/database/semester_terms.test.sql` (mirror student_plans_rls.test.sql; use new user ids
`cccccccc-...-03` / `dddddddd-...-04` and year 2099 to avoid clashes):
```sql
-- has_column season / year
-- A: insert (name, season, year) = ('Fall 2099','Fall',2099)          lives_ok
-- A: insert same again                                                 throws_ok 23505
-- A: insert ('Summer 2099','Fall',2099)                              throws_ok 23514 (name must match term)
-- A: insert ('Winter 2099','Winter',2099)                              throws_ok 23514
-- A: insert ('Spring 2099','Spring',null)                              throws_ok 23514 (pair)
-- A: insert ('My plan') legacy                                         lives_ok
-- A: update legacy -> set name='Spring 2099', season='Spring', year=2099   lives_ok (Set term)
-- A: update legacy row's season only (name unchanged)                  throws_ok 23514
-- B: insert ('Fall 2099','Fall',2099)                                  lives_ok (unique per student)
-- B: update A's rows set season='Summer'                               results_eq 0 rows
```
```powershell
npx supabase start            # needs Docker Desktop running
npx supabase migration up     # apply the new migration locally (does not wipe data)
npx supabase test db          # all pgTAP files must pass
```
Backfill check (local; run in Supabase Studio SQL editor at http://127.0.0.1:54323 before/after, or
insert sample legacy rows and re-run the UPDATE logic inside a transaction):
```sql
select name, season, year from public.semesters order by user_id, created_at;
-- Expect: "fall 2026 (draft)" -> name 'Fall 2026', season 'Fall', year 2026; 'My plan' unchanged with nulls.
```

### Level 3: Build + manual
```powershell
cd frontend; npm run build; cd ..
# Manual (against the LOCAL stack only: point frontend/.env.local at http://127.0.0.1:54321 with the local
# anon key from `npx supabase status`, or use a separate .env.development.local; restore afterwards):
cd frontend; npm run dev
```
Manual checklist:
- Add semester: Spring 2027 (catalog has 202720) -> linked; Search catalog tab opens directly.
- Add semester: Fall 2028 (not in catalog) -> unlinked; status line says so; manual entry works.
- Add the same term twice -> "You already have …".
- Menu order: Fall 2026, Spring 2027, Fall 2028, then legacy.
- Clear localStorage key `certpath.schedule.semester`, reload -> semester covering today is selected.
- Legacy semester -> notice -> Set term -> renamed and placed in order.
- Manual class with dates outside the semester -> warning shown, class still saves.
- Delete the selected semester -> default rule picks the next one.
- Phone width (375px): sheet and menu fit; no horizontal scroll.

## Final validation Checklist
- [ ] `npm run lint` 0 errors (frontend/)
- [ ] `npm test` all pass (frontend/)
- [ ] `npm run build` succeeds (frontend/)
- [ ] `npx supabase test db` all pass (local)
- [ ] Manual checklist done against the LOCAL stack
- [ ] Catalog-terms load failure handled (block the RPC in devtools → page still works, ranges fall back)
- [ ] No cloud changes made; final report tells the user to review + `npx supabase db push` the migration
      before deploying the frontend
- [ ] TASK.md / architecture.md / README updated

---

## Anti-Patterns to Avoid
- ❌ Don't edit old migrations or the existing pgTAP expectations to make things pass.
- ❌ Don't derive season/year from term code digits.
- ❌ Don't use `new Date('YYYY-MM-DD')` (UTC shift).
- ❌ Don't move classes between semesters automatically or block saving on date warnings.
- ❌ Don't add props/logic to Calendar.jsx for ranges; enrich semesters instead.
- ❌ Don't delete or silently rename legacy "My plan" semesters.
- ❌ Don't add new dependencies (date libraries, form libraries, React Testing Library).
- ❌ Don't push to the cloud project or change frontend/.env.local permanently.

## Confidence
8/10 for one-pass success. Main risks: the backfill SQL on real data with odd names (covered by the
"one row per term" ranking and the manual check), local Supabase/Docker availability for the pgTAP gate,
and UI polish of the season/year sheet on small screens.

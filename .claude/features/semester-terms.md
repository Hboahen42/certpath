## FEATURE:

Structured semesters: students pick a season + year instead of typing a semester name, semesters link to
SEMO catalog terms automatically, each semester has reliable dates, and the semester menu is ordered by date.

### Why

Today a semester is a free-text name (`AddSemesterModal.jsx`: "Semester Name", up to 40 characters) with an
optional "SEMO term" dropdown. That causes:

- The semester menu is in creation order (`listSemesters()` sorts by `created_at`), so creating Spring 2027
  before Fall 2026 lists Spring first. With no remembered choice, the page opens on the most recently
  *created* semester (`SchedulePage.jsx`: `semesters.at(-1)`), not the current one.
- Custom names ("My plan") have no dates, so they can't be ordered, have no previous/next arrows, and the
  calendar can't auto-switch to them.
- A semester can be linked to the wrong term (e.g. Fall linked to Spring 2027's term), which the app already
  has to detect after the fact (`termMatchesSemester`, the "Unlink" flow).
- The real term dates are thrown away: `catalog_terms()` returns `first_start` and `last_end`, but
  `catalogTermsFromRows` only keeps `termCode`, `label` and `sections`.

### Requirements

1. **Add semester = pick a term, not type a name.** The Add semester sheet asks for a season
   (Spring, Summer, Fall) and a year (a short range around today, e.g. last year through 3 years ahead).
   The semester's name is generated: "Fall 2027". No free-text name field.
2. **Automatic catalog link.** If the SEMO catalog has a term whose label matches the chosen season + year,
   the new semester is linked to it (`term_code`) with no extra step. If not (the term isn't published or
   loaded yet), the semester is created unlinked and links automatically, or with one tap, once that term
   is in the catalog. The existing "link term" path in Add class keeps working.
3. **Semester dates.** A linked semester's date range comes from the catalog term (`first_start` to
   `last_end`). An unlinked one uses the season's standard months (current `semesterDateRange`: Spring
   Jan–May, Summer Jun–Jul, Fall Aug–Dec). Students never type a date range.
4. **Adding classes stays manual.** Classes are still added to the semester being viewed; nothing is moved
   between semesters automatically. When a class's meeting dates fall outside the semester's dates, show
   a warning (not a block) in Add class / catalog search.
5. **Ordering.** The semester menu, the previous/next arrows and the default selection all use date order.
   With no remembered choice, the page opens on the semester covering today, else the next upcoming one,
   else the most recent past one.
6. **One semester per term per student.** A student can't add a second Fall 2027. Enforce in the database
   (constraint on season + year per user), not only in the form.
7. **Existing data.** Existing semesters whose names parse as season + year ("Fall 2026", "fall 2026 (draft)")
   are converted. Semesters whose names don't parse ("My plan") must not be lost; see Open decisions.
   Semesters linked to a term of a different season/year are flagged as today.
8. **Deleting a semester** (just added: "Delete <semester>" in the semester menu) keeps working.

### Open decisions (proposed defaults, confirm during PRP review)

- **Summer:** included as a season (SEMO has summer terms; `termLabel` already maps Jun–Jul to Summer).
- **Legacy custom names:** keep them as-is and show them last in the menu, with a "Set term" action to
  convert them; don't delete or rename them automatically.
- **Storage:** add `season` + `year` columns to `public.semesters` (and keep `name` generated from them
  for display/back-compat) rather than only parsing the name string.
- **Year range in the picker:** previous year through 3 years ahead.

## EXAMPLES:

No files in `.claude/examples/` cover this. Existing code to follow:

- `frontend/src/components/semesters/AddSemesterModal.jsx`: current form, term dropdown (`useCatalogTerms`),
  name/term mismatch check.
- `frontend/src/components/semesters/SemesterSelector.jsx`: semester menu (menu-button pattern via
  `useMenuButton`), including the new Delete item.
- `frontend/src/features/schedule/semesterManager.js`: `parseSemesterName`, `termMatchesSemester`,
  `semesterDateRange`, `getAdjacentSemesters`, `findSemesterForRange`, `findUpcomingSemester`,
  `deleteSemesterMessage`. Pure functions with tests in `frontend/tests/features/schedule/semesterManager.test.js`.
- `frontend/src/features/schedule/mappers.js`: `termLabel`, `catalogTermsFromRows`, `semesterFromRow`.
- `frontend/src/services/semesterService.js` and `frontend/src/hooks/useSemesters.js`: data access + state.
- `frontend/src/pages/SchedulePage.jsx`: default semester selection, add/delete handlers.
- `supabase/migrations/20261113061000_student_plans.sql`: `semesters` table, name length check,
  unique index `semesters_user_name_key`, RLS policies.
- `supabase/migrations/20261113060000_normalize_section_meetings.sql`: `catalog_terms()` (returns
  `term_code, typical_start, first_start, last_end, sections`).
- `supabase/tests/database/student_plans_rls.test.sql`: pgTAP RLS and cascade tests.

## DOCUMENTATION:

- Supabase CLI migrations: https://supabase.com/docs/guides/deployment/database-migrations
- Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
- pgTAP: https://pgtap.org/documentation.html
- WAI-ARIA menu button pattern (semester menu): https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/

## OTHER CONSIDERATIONS:

- Schema changes go through a new, version-controlled migration; never edit applied migrations. The cloud
  project may not have every local migration pushed yet (see TASK.md "Discovered During Work").
- Keep RLS: students only read/write their own semesters. Add pgTAP tests for any new constraint (duplicate
  term per student rejected; another student may use the same term).
- Catalog terms are SEMO data from the scraper. Don't invent terms or dates and present them as official;
  an unlinked semester's season months are an estimate and should read as such where dates are shown.
- A catalog term label comes from its most common start date (`termLabel(typical_start)`), so a term can be
  unlabelled ("Term 202790") when it has no dates. Matching season + year to a term must handle that.
- Don't assume a course is available because it's in the catalog, and don't treat planned as registered.
- Frontend is JavaScript/JSX only (no TypeScript), Tailwind, functional components. Keep files under ~500 lines.
- Tests: Jest for the pure semester logic (expected, edge and failure cases); pgTAP for the database.
- The local Supabase stack must be running (`npx supabase start`) to run `npx supabase test db`.

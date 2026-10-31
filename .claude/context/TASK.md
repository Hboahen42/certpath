# CertPath - Development Task Tracker

Last updated: October 31, 2026

## Status Legend

- [x] Completed or confirmed
- [ ] Pending, in progress, or not yet verified

Only mark implementation tasks complete after confirming the required functionality works.

## Phase 0: Planning and Project Setup

### Planning

- [x] Define CertPath's main purpose.
- [x] Select React with JavaScript and JSX.
- [x] Select FastAPI for backend services.
- [x] Select Supabase Cloud for database and authentication.
- [x] Select Tailwind CSS for styling.
- [x] Select FullCalendar React for the weekly schedule.
- [x] Choose the Coursicle-inspired dashboard direction.
- [x] Decide to support manual entry and catalog search.
- [x] Choose SEMO as the initial university.
- [x] Put Agent Teams implementation on hold.
- [ ] Save and review `.claude/context/PLANNING.md`.
- [ ] Save and review `.claude/context/TASK.md`.
- [x] Update `CLAUDE.md` with the finalized project paths.
- [x] Update the PRP commands to use the new paths.
- [ ] Create or update `requirements.md`.
- [ ] Create or update `architecture.md`.

### Repository Setup

- [x] Verify the CertPath Git repository is initialized.
- [ ] Verify the `.claude/` folder structure. (Missing: `requirements.md`, `architecture.md`, `examples/`.)
- [ ] Verify the React frontend starts successfully. (Lint passes; `npm run dev` not yet run.)
- [ ] Verify the FastAPI backend starts successfully. (Imports cleanly; `uvicorn` not yet run.)
- [x] Verify the `.gitignore` excludes credentials and generated files.
- [ ] Commit the project foundation. (Commit `446573c` exists, but PLANNING.md and TASK.md were committed empty.)

### Supabase Cloud

- [ ] Verify the Supabase Cloud project exists.
- [x] Verify the frontend environment configuration.
- [ ] Verify Supabase CLI authentication.
- [ ] Verify the Supabase CLI is linked to the correct project. (A local link to `certpath` exists; remote connection not verified.)
- [x] Verify the `initial_schema` migration file exists. (File is empty.)
- [ ] Review the initial database schema.
- [ ] Implement database migrations.
- [ ] Implement RLS policies.
- [ ] Apply migrations to the cloud project.
- [ ] Verify database access and authorization.

### Authentication

- [ ] Configure Supabase Auth.
- [ ] Implement sign-up.
- [ ] Implement sign-in.
- [ ] Implement sign-out.
- [ ] Implement session handling.
- [ ] Protect authenticated routes.
- [ ] Test authentication failures.

## Phase 1: Dashboard and Calendar

- [ ] Create the main dashboard layout.
- [ ] Create the sidebar navigation.
- [ ] Create the semester selector.
- [ ] Install and configure FullCalendar React.
- [ ] Display sample courses on the weekly calendar.
- [ ] Assign distinct colors to course blocks.
- [ ] Display course details when selected.
- [ ] Support desktop and mobile layouts.
- [ ] Add loading and empty states.
- [ ] Add frontend component tests.

## Phase 2: Semester and Course Management

### Semester Management

- [ ] Implement student semester creation.
- [ ] Implement semester selection.
- [ ] Retrieve saved semester plans.
- [ ] Associate planned courses with semesters.
- [ ] Test semester data isolation between users.

### Manual Course Management

- [ ] Create the manual course entry form.
- [ ] Validate required fields.
- [ ] Validate course codes.
- [ ] Detect duplicate courses within a semester.
- [ ] Implement course creation.
- [ ] Implement course editing.
- [ ] Implement course deletion.
- [ ] Save course information to Supabase.
- [ ] Display saved courses on the calendar.
- [ ] Add course management tests.

### Scheduling

- [ ] Support multiple meeting days.
- [ ] Support multiple meetings per course section.
- [ ] Support asynchronous courses.
- [ ] Detect overlapping meeting times.
- [ ] Consider meeting date ranges.
- [ ] Display schedule conflict warnings.
- [ ] Test scheduling edge cases.

## Phase 3: University Course Catalog

- [ ] Define the catalog provider interface.
- [ ] Create mock SEMO catalog data.
- [ ] Implement catalog course search.
- [ ] Implement section selection.
- [ ] Display meeting times.
- [ ] Add selected sections to semester plans.
- [ ] Investigate an authorized SEMO data source.
- [ ] Add catalog integration tests.

## Phase 4: Certification Recommendations

- [ ] Define the initial certification data model.
- [ ] Create course-to-certification mappings.
- [ ] Implement recommendation logic.
- [ ] Build the recommendations page.
- [ ] Explain why certifications are recommended.
- [ ] Add recommendation tests.

## Phase 5: Testing and Deployment

- [ ] Configure frontend linting.
- [ ] Configure Vitest.
- [ ] Configure React Testing Library.
- [ ] Configure Pytest.
- [ ] Configure Playwright.
- [ ] Test authentication and authorization.
- [ ] Test RLS policies.
- [ ] Test course creation and scheduling.
- [ ] Test catalog search.
- [ ] Test certification recommendations.
- [ ] Run full integration tests.
- [ ] Prepare production environment configuration.
- [ ] Deploy the frontend.
- [ ] Deploy the backend.
- [ ] Verify the deployed application.

## Open Decisions

- [ ] Decide whether scheduling conflicts block saving.
- [ ] Confirm or remove the seven-course semester limit.
- [ ] Define supported academic terms.
- [ ] Decide how completed courses are tracked.
- [ ] Select initial certification providers.
- [ ] Confirm catalog integration requirements.

## Discovered During Work

Record new issues and tasks here using:

- Date
- Description
- Priority
- Related feature
- Resolution or next action

### October 31, 2026

- PRP paths must be updated after moving planning files into `.claude/`. Resolved: `generate-prp.md` and `prp_base.md` now use `.claude/PRPs/` paths and CertPath validation commands. `execute-prp.md` had no path references.
- The original agent-team example includes TypeScript validation steps that do not match CertPath's JavaScript stack.
- The database migration and cloud connection require verification before proceeding.

Repository audit findings (Priority: High / Medium / Low):

- High, Foundation: PLANNING.md and TASK.md were committed empty in `446573c`. Next action: commit the current versions.
- High, Database: `supabase/migrations/20261031192939_initial_schema.sql` is an empty placeholder. Next action: write the initial schema and RLS policies.
- High, Context: `requirements.md` and `architecture.md` are missing, though CLAUDE.md requires reading them. Next action: create both.
- Medium, Backend: no `requirements.txt` or `pyproject.toml`, so `backend/.venv` packages are not reproducible. Next action: add a dependency file.
- Medium, Backend: code lives in `backend/main.py`; `backend/app/` and `backend/tests/` do not exist yet. Next action: restructure when the first backend feature is built.
- Medium, Auth: `supabase/config.toml` sets `site_url` to `http://127.0.0.1:3000`, but Vite runs on port 5173. Next action: align before configuring auth redirects.
- Medium, Frontend: Tailwind CSS, FullCalendar React, Vitest, React Testing Library and Playwright are not installed. Next action: covered by Phase 1 and Phase 5 tasks.
- Medium, Configuration: no `.env.example` files document the required environment variables. Next action: add frontend and backend examples without real values.
- Low, Frontend: `App.jsx`, `App.css`, `index.css`, assets and the `<title>` are still the Vite starter. `supabaseClient.js` does not check for missing env vars. Next action: replace during dashboard work.
- Low, Documentation: `README.md`, `LICENSE` (Cole Medin, 2025) and the root `package.json` description are still template content. Next action: replace with CertPath content; decide on licensing.
- Low, Repository: empty leftover `docs/`, `PRPs/` and `.claude/context/docs/` directories. Next action: remove or use.
- Low, Repository: `.claude/settings.local.json` is committed and contains template permissions. Next action: review permissions; consider untracking.
- Low, Git: branch is `master` with no remote, while the documented main branch is `main`. Next action: decide branch name and add the GitHub remote.
- Low, Context: `.claude/features/INITIAL.md` is still the unfilled template. Next action: fill in before the first `/generate-prp`.

## Current Focus

Complete the project foundation before starting dashboard implementation.

Next actions:

1. Save the planning and task-tracking files.
2. Verify the repository structure.
3. Verify Supabase Cloud configuration.
4. Review and implement the initial database schema.
5. Set up authentication and test access controls.
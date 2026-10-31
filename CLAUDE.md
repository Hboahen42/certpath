# CertPath Development Guidelines

## 🔄 Project Awareness & Context

- Always read `.claude/context/PLANNING.md` at the start of a new conversation to understand CertPath's architecture, goals, technology stack, and constraints.
- Check `.claude/context/TASK.md` before starting a new task. If the task is not listed, add a brief description and the current date.
- Follow the naming conventions, file structure, and architecture patterns described in `PLANNING.md`.
- Review `.claude/context/requirements.md` before implementing new features.
- Review `.claude/context/architecture.md` before making architectural changes.
- Read existing code before making modifications.
- Use the Python virtual environment located at `backend/.venv` when executing backend commands on Windows.

## 🏗️ Project Overview

CertPath is a student course planning and certification recommendation application.

The application allows students to:

- Create and manage semester schedules.
- Search university course catalogs.
- Manually add courses to their schedules.
- View classes in a Coursicle-inspired weekly calendar.
- Detect scheduling conflicts.
- Track completed and planned courses.
- Receive certification recommendations based on relevant coursework.

### Technology Stack

Frontend:
- React with JavaScript (JSX)
- Vite
- Tailwind CSS
- FullCalendar React
- Supabase JavaScript SDK

Backend:
- Python
- FastAPI
- Pydantic

Database and Authentication:
- Supabase Cloud
- PostgreSQL
- Supabase Auth
- Row Level Security (RLS)
- Supabase CLI for database migrations

Testing:
- Vitest for frontend unit tests
- React Testing Library for React components
- Pytest for backend tests
- Playwright for end-to-end testing

Development Environment:
- Windows
- PowerShell
- Git and GitHub
- Claude Code

## 📁 Project Structure

Follow this structure unless an approved architectural change requires otherwise.

```text
CertPath/
├── .claude/
│   ├── commands/
│   │   ├── generate-prp.md
│   │   └── execute-prp.md
│   ├── context/
│   │   ├── PLANNING.md
│   │   ├── TASK.md
│   │   ├── requirements.md
│   │   └── architecture.md
│   ├── features/
│   │   └── INITIAL.md
│   ├── PRPs/
│   │   ├── templates/
│   │   └── generated/
│   └── examples/
├── frontend/
│   └── src/
│       ├── components/
│       ├── features/
│       ├── pages/
│       ├── hooks/
│       ├── services/
│       └── lib/
├── backend/
│   ├── app/
│   │   ├── api/
│   │   ├── models/
│   │   ├── schemas/
│   │   └── services/
│   └── tests/
├── supabase/
│   └── migrations/
├── CLAUDE.md
├── README.md
└── .gitignore
```

Do not create empty directories unless required for the current task.

## 🧱 Code Structure & Modularity

- Keep files under 500 lines whenever practical. Split large files into smaller modules or components.
- Organize code by feature or responsibility.
- Each module should have one clear responsibility.
- Use consistent naming conventions.
- Reuse existing components and functions before creating new ones.
- Avoid unnecessary dependencies.
- Keep business logic separate from UI components.
- Do not introduce unrelated changes when implementing a feature.

### Frontend Rules

- Use JavaScript and JSX, not TypeScript.
- Use `.jsx` for React components and `.js` for JavaScript modules.
- Use functional React components and hooks.
- Use ES modules with `import` and `export`.
- Use Tailwind CSS for styling.
- Build reusable components.
- Use React hooks appropriately.
- Keep API requests and Supabase operations separate from presentation components.
- Use ESLint for code quality.
- Follow accessibility and responsive design practices.
- Handle loading, empty, success, and error states.

### Backend Rules

- Follow PEP 8.
- Use Python type hints.
- Use Pydantic for request and response validation.
- Use FastAPI routers to organize endpoints.
- Separate API routes from business logic.
- Use environment variables for configuration.
- Use `python-dotenv` when appropriate.
- Handle errors explicitly.
- Use asynchronous operations where supported and beneficial.
- Avoid blocking operations inside asynchronous endpoints.

### Database Rules

- Use Supabase Cloud as the primary database.
- Use PostgreSQL for persistent application data.
- Manage database schema changes through version-controlled SQL migrations.
- Never modify production schemas without reviewing the migration.
- Use foreign keys and appropriate database constraints.
- Create indexes where justified by actual query patterns.
- Enable RLS on student-owned tables.
- Ensure students only access records they are authorized to view.
- Never expose Supabase secret keys or database credentials in frontend code.
- Never commit environment files containing credentials.
- Do not use service-role privileges to bypass RLS for ordinary student operations.
- Avoid duplicating data unnecessarily.

## 📅 Course Scheduling Rules

- Support both manual course entry and university catalog search.
- Store university catalog courses separately from student-planned courses.
- Support multiple sections of the same course.
- Support courses with multiple meeting times.
- Support asynchronous online courses without fixed meeting times.
- Associate planned courses with a specific semester.
- Display scheduled classes in a weekly calendar.
- Detect conflicts based on overlapping meeting days, dates, and times.
- Do not assume a course is available for enrollment because it appears in the catalog.
- Do not treat a planned course as an officially registered course.
- Use mock catalog data until an authorized university data source is configured.

## 🧪 Testing & Reliability

- Write automated tests for new business logic.
- Update existing tests when behavior changes.
- Place frontend tests near their components or in an appropriate test directory.
- Place backend tests in `backend/tests/`.
- Include at least:
  - One expected-use test.
  - One edge-case test.
  - One failure-case test.
- Test course scheduling conflicts and validation rules.
- Test protected API endpoints.
- Test Supabase RLS policies for unauthorized access.
- Run relevant tests after making changes.
- Fix failing tests before marking tasks complete.
- Never modify tests solely to hide implementation failures.

## 🔐 Security

- Validate user input.
- Verify authentication on protected backend endpoints.
- Enforce authorization for student-owned resources.
- Use Supabase Auth for user authentication.
- Keep credentials in environment variables.
- Never expose service-role or secret keys to the browser.
- Do not log passwords, access tokens, or sensitive student information.
- Follow least-privilege principles.
- Review database security policies before deploying changes.

## 📋 Task Management

- Check `.claude/context/TASK.md` before starting work.
- Break large features into smaller tasks.
- Track task status accurately.
- Mark tasks complete only after implementation and validation.
- Record newly identified tasks under a "Discovered During Work" section.
- Update relevant documentation when behavior or architecture changes.

## 📚 Documentation & Explainability

- Update `README.md` when setup steps, dependencies, or major features change.
- Document important architectural decisions.
- Explain non-obvious code.
- Avoid unnecessary comments describing obvious operations.
- Document API endpoints and expected responses.
- Keep documentation consistent with the implementation.
- Use clear explanations understandable to an intermediate developer.

## 🧠 AI Behavior Rules

- Never assume missing requirements when they materially affect implementation.
- Ask for clarification when requirements are ambiguous.
- Verify libraries, APIs, and functions before using them.
- Confirm file paths exist before referencing them.
- Read relevant existing files before editing.
- Never delete unrelated code.
- Never overwrite existing implementations without reviewing them.
- Do not introduce TypeScript.
- Do not change the selected technology stack without approval.
- Do not invent university course data and present it as official.
- Report limitations, unfinished work, and failing tests.
- Prefer simple, maintainable implementations over unnecessary complexity.

## 🚀 PRP Development Workflow

CertPath uses the Context Engineering PRP workflow.

### 1. Read Project Context

Read:
- `.claude/context/PLANNING.md`
- `.claude/context/TASK.md`
- `.claude/context/requirements.md`
- `.claude/context/architecture.md`

Read additional relevant files when necessary.

### 2. Understand the Feature

Feature requests are stored in:

`.claude/features/`

### 3. Generate the PRP

Use the command:

`/generate-prp .claude/features/INITIAL.md`

PRP templates are stored in:

`.claude/PRPs/templates/`

Generated PRPs are stored in:

`.claude/PRPs/generated/`

### 4. Review the PRP

Before implementation:
- Verify requirements.
- Review the proposed architecture.
- Check dependencies.
- Confirm integration points.
- Review validation steps.
- Identify potential risks.

### 5. Execute the PRP

Use:

`/execute-prp .claude/PRPs/generated/feature-name.md`

Replace `feature-name.md` with the generated filename.

### 6. Validate

- Run relevant tests.
- Run linting tools.
- Verify expected functionality.
- Check error handling.
- Confirm database access controls where applicable.
- Review changes for unintended side effects.

### 7. Complete

- Update `.claude/context/TASK.md`.
- Update relevant documentation.
- Report completed work.
- Report unresolved issues.
- Suggest the next development task when appropriate.

## ✅ Definition of Done

A task is complete when:

- The implementation meets its requirements.
- Relevant tests pass.
- Existing functionality is preserved.
- Security requirements are satisfied.
- Documentation is updated where necessary.
- Task tracking reflects the completed work.
- No known critical issues remain unresolved.
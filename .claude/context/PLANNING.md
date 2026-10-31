# CertPath - Project Planning

## 1. Project Overview

CertPath is a web application designed to help college students plan their semester courses, organize class schedules, and find professional certifications related to their coursework.

The goal is to provide a centralized platform where students manage their academic plans and explore certifications relevant to their education and career interests.

CertPath will initially focus on Southeast Missouri State University (SEMO), with an architecture supporting additional universities in the future.

## 2. Project Goals

- Allow students to create and manage semester schedules.
- Provide a weekly calendar showing scheduled classes.
- Support manual course entry.
- Allow students to search university course catalogs.
- Detect overlapping class schedules.
- Save students' academic plans securely.
- Recommend professional certifications based on courses and academic interests.
- Provide a responsive interface for desktop and mobile devices.

## 3. Target Users

The primary users are college students planning their academic schedules.

Future versions might support academic advisors and university administrators, but these roles are outside the initial scope.

## 4. Technology Stack

### Frontend

- React with JavaScript and JSX
- Vite
- Tailwind CSS
- FullCalendar React
- Supabase JavaScript SDK

### Backend

- Python
- FastAPI
- Pydantic

### Database and Authentication

- Supabase Cloud
- PostgreSQL
- Supabase Auth
- Row Level Security
- Supabase CLI for database migrations

### Testing

- Jest
- React Testing Library
- Pytest
- Playwright

### Development Environment

- Windows with PowerShell
- Git and GitHub
- Claude Code

JavaScript is the frontend language. Do not introduce TypeScript unless the project requirements change.

## 5. Application Architecture

CertPath uses a React frontend, Supabase Cloud, and a Python backend for specialized server-side operations.

### Frontend Responsibilities

- Display the dashboard and weekly calendar.
- Manage authentication screens.
- Display course information.
- Handle forms and client-side validation.
- Communicate with Supabase for authorized student-owned data.
- Communicate with FastAPI for specialized backend functionality.

### Supabase Responsibilities

- Authenticate users.
- Store application data.
- Enforce database access policies.
- Manage relationships between courses, sections, semesters, and student schedules.

### FastAPI Responsibilities

- Handle specialized scheduling operations.
- Support university catalog integrations when needed.
- Generate certification recommendations.
- Provide protected endpoints for server-side functionality.

Avoid routing simple database operations through FastAPI without a clear technical or security reason.

### Authentication and Authorization

- Use Supabase Auth for user authentication.
- Use Row Level Security to restrict access to student-owned data.
- Verify access tokens on protected FastAPI endpoints.
- Never expose secret or service-role credentials to the frontend.

## 6. Core Features

### 6.1 Authentication

Students should be able to:

- Create an account.
- Sign in.
- Sign out.
- Recover account access.
- Maintain an authenticated session.

### 6.2 Semester Management

Students should be able to:

- View available semesters.
- Create personal semester plans.
- Switch between semesters.
- View courses associated with a selected semester.

A student's semester plan is separate from the university's official registration system.

### 6.3 Course Management

Students should be able to:

- Manually add courses.
- View course details.
- Edit planned course information.
- Remove planned courses.
- Associate courses with specific semesters.

Manual course entry should support:

- Course code.
- Course title.
- Semester.
- Meeting days.
- Start and end times.
- Optional location.
- Optional instructor.
- Optional start and end dates.

Course codes should be normalized for duplicate detection without unnecessarily altering the student's displayed input.

Semester load (REQ-4, decided 2026-12-04; replaces the earlier seven-course limit) follows SEMO's undergraduate credit-hour rules: fall and spring allow up to 18 credit hours normally and 19–20 with advisor approval; summer allows up to 9 normally and 10–13 with advisor approval (across all summer sessions). Loads needing approval are allowed with a note; adding a class with credits above the maximum is refused. Custom-named semesters with no season have no credit limit, and courses without credits count as 0. Enforced in the frontend only (`frontend/src/features/schedule/creditLoad.js`).

### 6.4 Weekly Calendar

The dashboard should display a Coursicle-inspired weekly schedule.

Features include:

- Weekly calendar layout.
- Colored course blocks.
- Day and time labels.
- Semester selector.
- Course detail interactions.
- Schedule conflict warnings.
- Responsive layout.

The design should take inspiration from Coursicle without copying its branding or proprietary assets.

Courses without fixed meeting times should appear in a separate asynchronous or unscheduled section.

### 6.5 Schedule Conflict Detection

Detect conflicts when two scheduled course meetings overlap.

Conflict detection should consider:

- Meeting days.
- Start and end times.
- Applicable meeting dates.
- Multiple meetings per section.
- Partial-term courses.

Students should receive clear warnings explaining which courses conflict.

Whether conflicts block saving or only produce warnings is an open product decision.

### 6.6 University Course Catalog

Students should be able to:

- Search courses by code or title.
- View available sections.
- View meeting times and relevant course details.
- Add a selected course section to a personal semester plan.

Begin with a mock SEMO catalog provider.

Do not represent mock course data as current official university information.

A real catalog integration requires verification of an authorized and reliable data source.

Catalog availability and university enrollment are separate from CertPath planning.

### 6.7 Certification Recommendations

CertPath should recommend certifications related to students' coursework and academic interests.

Initial functionality should include:

- Viewing recommended certifications.
- Displaying certification names and descriptions.
- Explaining why a certification is recommended.
- Showing relevant courses associated with a recommendation.

Begin with transparent, rule-based recommendations using a maintained course-to-certification mapping.

More advanced recommendation methods belong to a later phase.

## 7. Database Design

The proposed initial tables are:

| Table | Purpose |
|---|---|
| profiles | Student profile information |
| universities | Supported universities |
| terms | Academic terms |
| catalog_courses | University course definitions |
| course_sections | Available course sections |
| section_meetings | Meeting times for sections |
| student_semesters | Student-created semester plans |
| planned_courses | Courses added to student schedules |

### Data Design Rules

- A university has multiple academic terms.
- Catalog courses belong to a university.
- A catalog course has multiple sections.
- A section has zero or more scheduled meetings.
- Students have personal semester plans.
- Planned courses belong to a student's semester plan.
- Manually entered courses do not require a catalog course reference.
- Student-owned records require appropriate RLS policies.
- Database schema changes must use migrations.

The schema is provisional until reviewed and implemented.

## 8. Project Structure

```text
CertPath/
├── .claude/
│   ├── commands/
│   ├── context/
│   │   ├── PLANNING.md
│   │   ├── TASK.md
│   │   ├── requirements.md
│   │   └── architecture.md
│   ├── features/
│   ├── PRPs/
│   │   ├── templates/
│   │   └── generated/
│   └── examples/
├── frontend/
├── backend/
├── supabase/
│   └── migrations/
├── CLAUDE.md
├── README.md
└── .gitignore
```

Directories should be created as needed rather than generating unnecessary placeholders.

## 9. Development Phases

### Phase 1: Project Foundation

- Initialize React with JavaScript.
- Initialize FastAPI.
- Create the Supabase Cloud project.
- Configure environment variables.
- Initialize database migrations.
- Configure authentication.
- Implement initial database policies.
- Establish testing and linting tools.

### Phase 2: Dashboard and Calendar

- Build the main application layout.
- Add navigation and semester selection.
- Implement the weekly calendar.
- Display sample course schedules.
- Build responsive layouts.

### Phase 3: Course and Semester Management

- Create personal semester plans.
- Add, edit, and remove manual courses.
- Persist planned courses in Supabase.
- Implement validation.
- Implement conflict detection.
- Display saved courses on the calendar.

### Phase 4: University Course Catalog

- Create a catalog provider interface.
- Add a mock SEMO catalog.
- Implement course and section search.
- Allow students to add catalog sections to their plans.
- Investigate verified university catalog integration.

### Phase 5: Certification Recommendations

- Create certification mappings.
- Implement recommendation logic.
- Build certification recommendation screens.
- Explain course-to-certification relationships.

### Phase 6: Testing and Deployment

- Complete unit and integration tests.
- Test authorization and RLS policies.
- Test core user workflows.
- Improve accessibility and performance.
- Prepare deployment configuration.
- Deploy the application.

## 10. Development Principles

- Build one feature at a time.
- Keep components modular.
- Prefer straightforward implementations.
- Avoid adding dependencies without a clear need.
- Validate changes before marking tasks complete.
- Maintain clear separation between planning data and official university records.
- Document important architectural decisions.
- Keep the repository secure and maintainable.

## 11. Open Decisions

The following decisions require further discussion:

1. Whether scheduling conflicts should block saving.
2. ~~Whether the seven-course limit should remain.~~ Decided 2026-12-04: replaced by SEMO credit-hour limits (section 6.3).
3. Which academic terms should be available by default.
4. Whether manually entered courses should support recurring meeting exceptions.
5. Which verified university catalog source will be used.
6. How completed courses should be recorded.
7. Whether students should share schedules with others.
8. Which certification providers should be supported initially.

Do not treat these items as finalized requirements until they are resolved.

## 12. Current Project Status

The project is in its initial setup stage.

The selected stack and intended architecture are documented. Supabase Cloud setup and migration initialization have been discussed, but successful completion of the full environment has not yet been verified.

Agent Teams are on hold. Development will initially use the standard Claude Code and PRP workflow.
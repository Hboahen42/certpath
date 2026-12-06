# CertPath — SPEC

## Problem
College students plan their semesters across scattered tools: the university's class schedule, a notes app, a
paper calendar. Few know which professional certifications their courses already prepare them for, so they miss
the chance to plan toward a certification while the material is fresh.

## Users
- **Student** (main user): plans classes for each semester, checks the weekly schedule, and looks for certifications related to their courses.
- **Academic advisor** (stakeholder, not a user): needs students to understand that suggestions are guidance, not official advice, and that a planned class is not a registration.
- One account per student (email + password, or Google). Each student sees only their own data.

## Must (the demo depends on these)
- **F1 Sign in and onboarding**: email or Google account, password reset, four onboarding questions (name, school, major, career goal)
- **F2 Semesters**: create "Fall 2026"-style semesters (season + year), switch between them, delete one
- **F3 Manage semester courses** (UC-1): add, edit and remove a class with course code, title, credits, meeting days and times, and optional dates
- **F4 Weekly calendar**: every class of the selected semester on a week grid, on the dates it actually meets
- **F5 SEMO catalog search**: browse or search SEMO's published class schedule for the semester and add a section in one tap
- **F6 AI key settings**: connect the student's own Claude or ChatGPT API key, stored encrypted
- **F7 Certification recommendations** (UC-2): AI-researched certifications for the student's courses, with the courses that support each one

## Should (only after every Must works end to end)
- **F8 Credit-hour limits**: keep each semester within SEMO's credit-hour rules
- **F9 Schedule conflicts**: show when two classes meet at the same time
- **F10 Certification chat**: ask the AI follow-up questions about certifications
- **F11 Semester summary and greetings**: credits, classes, hours per week, next class, and a rotating greeting
- **F12 Settings**: one page for profile, account (change password, sign out, delete account), AI assistant, calendar options and appearance (System / Light / Dark)

## Won't (out of scope for this version)
Registering for classes, seat counts or waitlists, prerequisites and degree audits, schools other than SEMO in the
catalog, CertPath paying for AI use (each student brings their own key), company logos, official or guaranteed
certification advice, a native mobile app, notifications, account export, and deployment to a public server (the demo runs on
localhost against Supabase Cloud).

## Next version (ideas, not planned yet)
- **In-app feedback**: a "Send feedback" sheet (Bug / Idea / Something's confusing / Other, a message, optional
  "you can email me") saved to a `feedback` table that students can add to but not read (RLS, pgTAP-tested), with
  the page, screen size and theme attached. Later: a 👍 / 👎 on each certification card to rate recommendations

## Business rules
- A semester is a season (Spring, Summer, Fall) plus a year, named "{Season} {year}". One per term per student.
- Course codes are 2 letters + 3 digits, stored in upper case. The same code can't be added twice to one semester, in any letter case; it can in another semester.
- Course title is required (1–120 characters). Credits are optional and never negative (steps of 0.5).
- A meeting has days with a start and end time (end after start), or "No set time" (online). A class has 1–4 meetings.
- Optional class dates apply to every meeting (end on or after start). A class whose dates fall in another of the student's semesters is saved there.
- Credit hours per semester: Fall/Spring up to 18 normal, 19–20 need advisor approval (allowed with a note), above 20 refused. Summer: 9 normal, 10–13 with approval, above 13 refused. Missing credits count as 0. Semesters without a season have no limit.
- Two classes conflict when they share a weekday that falls inside both date ranges and their times overlap. Back-to-back is not a conflict. Conflicts warn, never block.
- A catalog semester can only be linked to the SEMO term with the same season and year.
- Recommendations are AI-researched per course with the student's own key, at most 8 courses per refresh. More than 3 paid lookups need the student's OK first. Only computer certifications and only links the web search actually returned are kept. Labels say "AI-suggested", never "official".
- Shared research is opt-in (off by default). It is used only for catalog courses, with the official catalog title.
- Students can read and change only their own records (row-level security). API keys are never returned to the browser or logged.
- Deleting an account needs the word DELETE typed, deletes only the signed-in student's own account (identity from the verified token), and removes every student table through ON DELETE CASCADE. Calendar and appearance settings are saved per device; profile and AI settings per account.

## Constraints
React + Vite + Tailwind (JavaScript/JSX) frontend; FastAPI + Pydantic backend (for the AI features); Supabase Cloud
(PostgreSQL, Auth, row-level security) with versioned SQL migrations. Runs with `npm run dev` (frontend) and
`uvicorn main:app` (backend). Tests: `npm test` (Jest + React Testing Library), `pytest`, and `npx supabase test db`
(pgTAP). Catalog data comes from SEMO's public class schedule (`backend/scraper/`).

## Pitch (one line)
"Plan your semester and see which certifications your classes are already preparing you for."

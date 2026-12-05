# TASKS — build order

One slice at a time. A slice is done when its tests pass, a human has checked it in the browser, and it is
committed. Dates come from `.claude/context/TASK.md`. "AI browser check" means an automated Playwright run
written by the AI assistant, not a human check.

- [x] **Slice 0 — Walking skeleton** (2026-10-31): Vite + React app, FastAPI `/health`, Supabase project linked, PRP workflow and project rules
- [x] **Slice 1 — F4 Weekly calendar + F11 Summary and greetings** (2026-11-12, AC-4.x, AC-11.x): week grid on sample data, summary card, rotating greetings. Team reviewed in the browser (screenshot-driven fixes on 2026-11-12 and 2026-11-13)
- [x] **Slice 2 — F1 Sign in and onboarding** (2026-11-12, AC-1.1 – AC-1.6): email + Google, onboarding questions, `profiles` with RLS. Real Google sign-in checked by the team against the cloud project on 2026-11-13
- [ ] **Slice 3 — F3 Saved courses + F5 SEMO catalog** (2026-11-13, AC-3.x, AC-5.x): scraper and importer, student plan tables with RLS, catalog search. Tests pass, committed. Human check of the 2026-12-04 catalog redesign pending
- [ ] **Slice 4 — F9 Schedule conflicts + calendar navigation** (2026-11-18 – 2026-12-01, AC-9.1 – AC-9.5, AC-4.5, AC-4.6): side-by-side layout, conflict toggle, drag to pan, semester switching while scrolling, Today/next-semester pill. Tests pass, AI browser checks passed (Chromium, WebKit, Firefox), committed. Human check pending
- [ ] **Slice 5 — F2 Semesters + F3 editing** (2026-12-02, AC-2.1 – AC-2.7, AC-3.7 – AC-3.9): season + year semesters linked to SEMO terms, delete semester, edit class, dates pick the semester. Tests pass (Jest, integration, pgTAP), committed. Delete semester and edit class not clicked through by a human yet
- [x] **Slice 6 — F6 AI key settings** (2026-12-02, AC-6.1 – AC-6.7): encrypted bring-your-own key. A real OpenAI key was saved and verified by the team on 2026-12-03
- [ ] **Slice 7 — F7 Certification recommendations** (2026-12-03, AC-7.1 – AC-7.10): AI research per course, cards, "I've taken this", ask-before-paying, opt-in shared results. Tests pass, AI browser checks passed with a fake AI, committed. A real research run on the team's key pending
- [ ] **Slice 8 — F10 Certification chat** (2026-12-03, AC-10.1 – AC-10.5): Tests pass, AI browser check passed with a fake AI (21/21), committed. A real chat on the team's key pending
- [ ] **Slice 9 — F8 Credit-hour limits + catalog browse cards** (2026-12-04, AC-8.1 – AC-8.8, AC-5.1 – AC-5.6): replaces the 7-course rule; catalog lists classes without typing, paged section cards. Tests pass, AI browser check with sample data, committed (not pushed). Human check against real data pending
- [ ] **Slice 10 — F12 Settings** (2026-12-04, AC-12.1 – AC-12.12): Settings page (profile, account with change password and delete account, AI assistant moved from Certifications, calendar, appearance System/Light/Dark, about); `DELETE /api/me`. Tests pass, AI browser check with mocked services (18/18). Not committed. Human check pending, and delete account still needs one real test with a throwaway account
- [ ] **Freeze** — full test run (Jest, pytest, pgTAP), human demo-checklist pass (docs/ACCEPTANCE.md), demo script and ≤5-minute backup video, slides, push to GitHub and give the instructor access (due 2026-12-08)

# CertPath Project Structure

The current repository layout (updated 2026-12-04). Generated and machine-specific folders
(`node_modules/`, `backend/.venv/`, `dist/`, `coverage/`, `__pycache__/`, `supabase/.temp/`) and
local env files are omitted.

```text
CertPath/
├── .claude/
│   ├── agents/database-engineer.md
│   ├── commands/                # /generate-prp, /execute-prp
│   ├── context/                 # PLANNING.md, TASK.md, architecture.md
│   ├── features/                # feature requests (INITIAL.md, ai-certifications.md, semester-terms.md)
│   ├── PRPs/
│   │   ├── generated/           # PRPs written for each feature
│   │   └── templates/prp_base.md
│   └── settings.local.json
├── backend/
│   ├── app/
│   │   ├── api/                 # FastAPI routers: me, ai_key, recommendations, chat
│   │   ├── core/                # config, auth (Supabase token check), crypto, db, rate_limit
│   │   ├── schemas/             # Pydantic models: ai, research, chat
│   │   └── services/            # AI providers (ai/), key store, research, chat, meeting_parser
│   ├── data/                    # scraped SEMO schedule JSON (importer input)
│   ├── scraper/                 # Node + Playwright scraper (own package.json, Jest tests in tests/)
│   ├── scripts/import_semo_courses.py   # loads backend/data/ into Supabase (service role, root .env)
│   ├── tests/                   # pytest
│   ├── main.py
│   └── requirements.txt
├── docs/project-structure.md
├── frontend/
│   ├── public/favicon.svg
│   ├── src/
│   │   ├── components/
│   │   │   ├── auth/            # Google button, form alerts, form rows
│   │   │   ├── calendar/        # weekly grid, events, now line, shortcut pill
│   │   │   ├── certifications/  # cards, AI settings, chat, research status
│   │   │   ├── courses/         # Add class form, catalog search + section cards, Course Details
│   │   │   ├── dashboard/       # greeting, semester summary
│   │   │   ├── flow/            # full-screen steps: welcome, questions, account
│   │   │   ├── layout/          # top bar, profile menu, tab bar
│   │   │   ├── onboarding/      # onboarding answer fields (also used by Profile)
│   │   │   ├── profile/         # Profile sheet
│   │   │   ├── semesters/       # semester menu, Add semester
│   │   │   ├── ui/              # Sheet, ConfirmSheet, SegmentedControl, Switch, ProgressRing, ...
│   │   │   └── FloatingAddButton.jsx
│   │   ├── features/            # business logic: auth, certifications, greeting, notifications,
│   │   │                        # onboarding, schedule (course model, conflicts, credit limits, catalog display)
│   │   ├── hooks/               # React hooks (useCatalogSearch, usePlannedCourses, useMenuButton, ...)
│   │   ├── lib/                 # supabaseClient, config readers, time helpers
│   │   ├── pages/               # Schedule, Certifications, Welcome, GetStarted, SignIn, ...
│   │   ├── services/            # Supabase and backend API calls
│   │   ├── App.jsx
│   │   ├── index.css            # Tailwind v4 design tokens (light + dark)
│   │   └── main.jsx
│   ├── tests/
│   │   ├── components/          # React Testing Library (*.test.jsx, jsdom)
│   │   ├── features/ hooks/ lib/ services/   # logic tests (*.test.js, Node)
│   │   ├── integration/         # opt-in, local Supabase only
│   │   └── setupComponentTests.js
│   ├── babel.config.cjs         # Jest only
│   ├── eslint.config.js
│   ├── index.html
│   ├── jest.config.js           # "unit" and "components" projects
│   ├── package.json
│   ├── postcss.config.js
│   └── vite.config.js
├── supabase/
│   ├── migrations/              # catalog, import RPC, profiles, student plans, semester terms,
│   │                            # AI credentials, course research, shared research
│   ├── tests/database/          # pgTAP RLS tests
│   └── config.toml
├── .env.example                 # root .env: importer settings
├── .gitignore
├── CLAUDE.md
├── LICENSE                      # MIT
├── package.json                 # project-root tools: the Supabase CLI only
└── README.md
```

## Notes

- **Three Node projects:** `frontend/` (the app), `backend/scraper/` (the scraper) and the root (the
  Supabase CLI). Each has its own `package.json`; run `npm install` in the one you need.
- **Env files** (all git-ignored): root `.env` for the importer, `backend/.env` for the API,
  `frontend/.env.local` for the app. Each has a committed `.env.example`.
- **Migrations:** `20261031192939_initial_schema.sql` is an empty placeholder and
  `20261112070241_import_semo_catalog_rpc.sql.sql` has a doubled extension. Both are recorded in the
  cloud project's migration history, so they stay as they are.

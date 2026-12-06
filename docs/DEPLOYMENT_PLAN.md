# CertPath Deployment Plan

| | |
|---|---|
| Status | In progress (2026-12-05). Frontend live at https://certpath-xi.vercel.app; backend on Render. The unticked boxes below are what's left |
| Owners | Humphrey Boahen, Nazha Hossain |
| Written | 2026-12-05 |
| Scope change | `docs/SPEC.md` lists "deployment to a public server" under **Won't**. Move it to Should (or note it as post-course work) before starting |

## 1. Target architecture

```
Browser ──► Vercel        React app (static files built by Vite)
   │
   ├──► Supabase Cloud    Auth (email, Google), Postgres with RLS     ← already running
   └──► Render            FastAPI backend (AI key, recommendations, chat, delete account)
```

| Piece | Host | Why |
|---|---|---|
| Frontend | **Vercel** (Hobby, free) | Vite app with no server code; Vercel builds it from GitHub on every push |
| Backend | **Render** web service | Needs an always-on process (see 1.1). Simple GitHub deploys, no Docker, health checks |
| Database and auth | **Supabase Cloud** | Already in use; migrations are applied with `npx supabase db push` |

### 1.1 Why the backend is not on Vercel

Vercel runs Python as serverless functions that are frozen once the response is sent. The backend relies on a
long-lived process:

- `POST /recommendations/refresh` replies right away and keeps researching courses with FastAPI `BackgroundTasks`
  (`backend/app/api/recommendations.py`). Each course is two AI calls plus web searches and can take minutes. On
  serverless that work would be cut off.
- The per-user rate limiter (`backend/app/core/rate_limit.py`) and the refresh lock live in memory. They only work
  with one long-running instance.

**Rule: run exactly one backend instance.** Do not turn on autoscaling or a second instance until the rate limiter
and lock move to shared storage (Postgres or Redis).

### 1.2 Alternatives considered

| Option | Verdict |
|---|---|
| Railway | Fine alternative to Render; similar setup, trial credits then usage billing |
| Fly.io | Works, but needs a Dockerfile and has no free tier |
| Google Cloud Run | Needs a Dockerfile, and "CPU always allocated" plus min instances = 1, or background research is throttled |
| Vercel Python functions | Rejected (see 1.1) |

## 2. Prerequisites

- [x] Accounts: Vercel and Render, both signed in with GitHub and given access to `Hboahen42/certpath`
- [x] All Supabase migrations pushed to the cloud project (`npx supabase migration list` shows no pending ones)
- [x] CI is green on `main` (README badge)
- [ ] The **current** `CERTPATH_KEY_ENCRYPTION_KEYS` value from the backend `.env` that talks to Supabase Cloud is
      at hand. A new key makes every saved student AI key unreadable
- [ ] The Supabase Cloud publishable key and secret key (dashboard → Project Settings → API keys)
- [ ] Decision: Render Free (sleeps after about 15 minutes idle, first request then takes 30–60 s) or a paid instance
      (no sleep). Check Render's current pricing before choosing

## 3. Code changes needed before deploying

Small, reviewable changes, each with its own commit:

| # | Change | Why |
|---|---|---|
| 3.1 | `frontend/vercel.json` with a rewrite of every path to `/index.html` | React Router handles `/settings`, `/certifications`, `/auth/callback`, `/update-password` and the other routes in the browser. Without the rewrite, a refresh or an email link to those paths is a Vercel 404 |
| 3.2 | `render.yaml` (Render Blueprint) for the backend | Records the build and start commands, health check and env var names in the repo, so the setup is reviewable and repeatable |
| 3.3 | Docs: SPEC.md scope line, README "Deployment" section, `.claude/context/TASK.md` entry | Keep documentation in step with the implementation |

No application code needs to change: the frontend already reads `VITE_API_URL`, and the backend already reads
`ALLOWED_ORIGINS` and refuses to start when a required variable is missing.

## 4. Step-by-step rollout

Do the steps in order: each one needs a URL from the step before.

### Step 1: Backend on Render

| Setting | Value |
|---|---|
| Service type | Web service, from the GitHub repo, branch `main` |
| Root directory | `backend` |
| Runtime | Python |
| Build command | `pip install -r requirements.txt` |
| Start command | `uvicorn main:app --host 0.0.0.0 --port $PORT` |
| Health check path | `/health` |
| Instances | 1 (no autoscaling) |

Environment variables (Render → Environment). **None of these go in the frontend.**

| Variable | Value | Required |
|---|---|---|
| `PYTHON_VERSION` | `3.14.7` (matches local and CI) | Yes |
| `SUPABASE_URL` | Supabase Cloud project URL | Yes |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase Cloud publishable key | Yes |
| `CERTPATH_KEY_ENCRYPTION_KEYS` | The existing key (see Prerequisites) | Yes |
| `ALLOWED_ORIGINS` | `https://certpath-xi.vercel.app` (the Vercel address from Step 2) | Yes |
| `SUPABASE_SECRET_KEY` | Supabase Cloud secret key (`sb_secret_...`) | For delete account and shared research |
| `ANTHROPIC_MODEL`, `OPENAI_MODEL`, `*_RESEARCH_MODEL` | Only to override the defaults | No |

Never set `ANTHROPIC_BASE_URL`, `ANTHROPIC_CUSTOM_HEADERS`, `OPENAI_BASE_URL`, `OPENAI_ORG_ID` or
`OPENAI_PROJECT_ID`: the backend refuses to start with them.

Check: `https://<render-domain>/health` returns `{"status": "ok", "app": "CertPath"}`.

### Step 2: Frontend on Vercel

| Setting | Value |
|---|---|
| Root directory | `frontend` |
| Framework preset | Vite (auto-detected) |
| Build command / output | `npm run build` / `dist` (defaults) |
| Production branch | `main` |

Environment variables (Vercel → Settings → Environment Variables). These are built into the JavaScript bundle and
are public by design: only publishable values here.

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | Supabase Cloud project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase Cloud publishable key |
| `VITE_API_URL` | `https://<render-domain>` (no trailing slash) |
| `VITE_AUTH_PROVIDERS` | `google` (empty to hide the Google button) |

`VITE_` variables are fixed at build time: after changing one, redeploy.

### Step 3: Connect the pieces

- [x] **Render:** set `ALLOWED_ORIGINS` to the exact production URL, `https://certpath-xi.vercel.app` (scheme, no
      trailing slash). Render restarts the service. A mismatch makes every backend call fail with a CORS error
- [x] **Supabase** (Authentication → URL Configuration):
  - Site URL: `https://certpath-xi.vercel.app`
  - Redirect URLs: add `https://certpath-xi.vercel.app/auth/callback` and `https://certpath-xi.vercel.app/update-password`
    (`frontend/src/services/authService.js` sends sign-up, magic-link, Google and password-reset links there).
    Keep the `localhost:5173` entries for local development
- [x] **Google Cloud console** (OAuth client): the authorized redirect URI stays Supabase's callback. Add the Vercel
      domain to authorized JavaScript origins only if Google asks for it
- [ ] **Supabase email templates:** confirm they use `{{ .RedirectTo }}` / Site URL, so links point at Vercel and not
      localhost

### Step 4: Smoke test on production

Use a throwaway account. Tick every line before calling the deployment done:

- [x] Open the Vercel URL; refresh on `/settings` (no 404)
- [x] Sign up with email; the confirmation link opens `/auth/callback` on Vercel and finishes onboarding
- [x] Sign in with Google
- [ ] Forgot password: the email link opens `/update-password` and the new password works
- [ ] Add a semester, search the SEMO catalog, add a section, add a class by hand, remove a class
- [ ] Save an AI key in Settings → AI assistant (backend reachable, no CORS error in the browser console)
- [ ] Certifications: recommendations finish for at least two courses (background research survived)
- [ ] Ask the chat one question
- [ ] Switch to Dark, reload: still dark
- [ ] Delete the throwaway account; it is gone from Supabase → Authentication → Users
- [ ] Phone-sized window: no horizontal scrolling

## 5. Ongoing operation

| Topic | Plan |
|---|---|
| Deploys | Both services auto-deploy from `main`. Turn on "wait for CI" (Render: Auto-Deploy "After CI checks pass"; Vercel: only promote when GitHub checks pass) so a red build never ships |
| Database changes | Push migrations with `npx supabase db push` **before** merging code that needs them; CI runs pgTAP on every push |
| Preview deploys | Vercel previews have their own URLs. The AI features fail there unless the preview origin is added to `ALLOWED_ORIGINS`; sign-in redirects need the preview URL in Supabase too. Acceptable for a class project: test on production |
| Logs | Render → Logs for the backend; Vercel → Deployments for build logs. The backend never logs keys, tokens or passwords |
| Health | Render's health check on `/health` restarts the service if it stops answering |
| Cold starts (free tier) | Open the app a minute before a demo so the backend wakes up |

### 5.1 Secrets

| Secret | Lives in | Never in |
|---|---|---|
| `CERTPATH_KEY_ENCRYPTION_KEYS` | Render only; keep a backup copy offline | Git, Vercel, chat |
| `SUPABASE_SECRET_KEY` | Render only | Git, Vercel, the browser |
| Supabase publishable key | Vercel and Render | (public by design) |

Rotating the encryption key: put the new key first, a comma, then the old one; once students have re-saved their AI
keys, remove the old one (see `backend/.env.example`).

## 6. Rollback

| Problem | Action |
|---|---|
| Bad frontend release | Vercel → Deployments → previous deployment → "Promote to Production" (instant) |
| Bad backend release | Render → Deploys → previous deploy → "Rollback" |
| Bad migration | Write a new forward migration that undoes it; never edit an applied migration |
| Leaked secret | Rotate it in Supabase (secret key) or with the key-rotation steps above, update Render, redeploy |

## 7. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| A new encryption key on Render | Every student must re-enter their AI key | Reuse the existing key (Prerequisites) |
| `ALLOWED_ORIGINS` typo | All AI features fail with CORS errors | Copy the URL from the Vercel dashboard; check the browser console in the smoke test |
| Missing Supabase redirect URLs | Email confirmation and password reset land on localhost or fail | Step 3 checklist; smoke test covers both links |
| More than one backend instance | Rate limits and the refresh lock stop holding | One instance (1.1) |
| Free-tier sleep during a demo | First request takes 30–60 s | Wake it up beforehand, or use a paid instance |
| Students' own AI keys are billed per use | Unexpected costs for them | Already mitigated in the app: 8 courses per refresh, confirmation before more than 3 paid lookups, rate limits |

## 8. Definition of done

- [ ] Section 3 changes merged with CI green
- [ ] Backend live on Render with a passing health check
- [ ] Frontend live on Vercel
- [ ] Every Step 4 smoke-test line ticked
- [ ] README has the live URL and a Deployment section; SPEC.md scope updated; TASK.md entry added

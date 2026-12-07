# Ctruh Assessment Platform

Internal app for HR to run timed MCQ aptitude tests for new joiners and see auto-graded results.
One Next.js (App Router, TypeScript, Tailwind) codebase, one PostgreSQL database via Prisma.
The full spec is in [Ctruh Assessment Platform — Claude Code Handoff.md](<./Ctruh Assessment Platform — Claude Code Handoff.md>).

## Run locally

```bash
cp .env.example .env          # then edit HR_EMAIL, HR_PASSWORD, SESSION_SECRET
docker compose up -d          # Postgres on :5432
npm install
npx prisma migrate dev        # creates the tables
npx prisma db seed            # optional: sample role, 10 questions, 3 candidates (links are printed)
npm run dev                   # http://localhost:3000
```

Log in at `/login` with `HR_EMAIL` / `HR_PASSWORD`.

### Environment variables

The database is either one `DATABASE_URL` (local Postgres) or the Supabase variables `SUPABASE_PROJECT_REF` + `SUPABASE_DB_PASSWORD` (see Deploy). If `SUPABASE_PROJECT_REF` is set it wins over `DATABASE_URL`, so comment it out to use your local database. The password is URL-encoded for you. Use `npm run db:deploy` / `npm run db:migrate` (not bare `npx prisma ...`) so these variables are honoured.

| Name | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection string, e.g. `postgresql://postgres:postgres@localhost:5432/assessment` |
| `HR_EMAIL` | HR login email. Comma-separated list allowed. |
| `HR_PASSWORD` | One shared password, or a comma-separated list matching `HR_EMAIL` by position |
| `SESSION_SECRET` | 32+ random characters, signs the session cookies (`openssl rand -base64 32`) |
| `APP_BASE_URL` | Used to build candidate links, `http://localhost:3000` for now |

## How it works

1. HR picks or adds a role, uploads the question Excel and sets the total minutes, reviews, and approves the bank.
2. HR uploads a candidate Excel (Name, Email). Each row gets a unique link `/t/<first>-<last>-<role>-<6 random chars>`. **Export links** downloads them as Excel; HR shares them.
3. The candidate confirms name + email, grants camera and screen access (nothing is recorded or stored), and takes the exam. The server owns the clock and auto-submits at the deadline.
4. Grading happens on the server at submit. HR sees results at `/hr/roles/[id]` and per-candidate reports at `/hr/candidates/[id]`.

Excel templates: `/templates/question-bank-template.xlsx` and `/templates/candidate-template.xlsx` (regenerate with `npm run templates`).

## Marking

Fixed for every exam: **+1** correct, **−0.25** wrong, **0** not attempted. There is no Marks column; it is ignored if present in an upload. Scores can go negative and are not clamped. Maximum score = number of questions. See `lib/marking.ts`.

## Notes for maintainers

- **Auth:** `proxy.ts` (Next 16's name for middleware) gates `/hr/*` and `/api/hr/*`; every page and route handler re-checks too. Login is rate-limited to 5/min per IP (in memory: swap for a shared store if you run more than one instance).
- **Correct answers never leave the server** for candidate routes (`/api/t/*` selects only id, order, text, options).
- **Expired attempts** are submitted on any request for that candidate and by a sweep on HR page loads. TODO: add a cron once deployed.
- **Bank versions:** replacing a bank creates a new version that needs approval; invited candidates keep theirs. Duplicate emails are rejected per role across all versions.
- **UI:** plain Tailwind components instead of shadcn/ui, to keep the project small. Easy to add later.
- **Not built (v1 out of scope / open questions):** shuffling, tab-switch logging, pass marks, per-question editing, checking that the shared surface is the entire screen.

## Deploy: Render (backend) + Netlify (frontend)

```
Browser ──► Netlify (Next.js pages) ──/api/* proxied──► Render (API, grading) ──► Supabase Postgres
                     └── server-rendered pages fetch data from the Render API
```

The frontend never touches the database. Browser calls to `/api/*` are proxied by Netlify to Render, so cookies stay on the Netlify domain and no CORS setup is needed. With `BACKEND_URL` unset (local dev) the pages read the database directly, as before.

**1. Database on Supabase (free tier works)**
1. Create a project at supabase.com and save the database password.
2. Open **Connect → Direct connection**. The host looks like `db.<project-ref>.supabase.co`; the `<project-ref>` is the only part you need, plus your password.
3. The app reads two variables: `SUPABASE_PROJECT_REF` and `SUPABASE_DB_PASSWORD` (the user `postgres`, port `5432` and database `postgres` are the defaults; override with `SUPABASE_DB_USER`, `SUPABASE_DB_PORT`, `SUPABASE_DB_NAME`).
4. The direct connection is **IPv6-only**. If Render cannot reach it (connection errors or timeouts at startup), switch to Supabase's *Session pooler* by setting `SUPABASE_DB_HOST=aws-0-<region>.pooler.supabase.com` and `SUPABASE_DB_USER=postgres.<project-ref>`. Do not use the Transaction pooler (port 6543).
5. Free-tier limits: the project pauses after about a week without activity (restore it from the Supabase dashboard), and there are no restorable backups, so export the results Excel after each batch. Pinging `/api/health` every few hours from a scheduler should keep it awake.

**2. Backend on Render**
1. Push the repo to GitHub. In Render choose **New → Blueprint** and select the repo. `render.yaml` creates the web service (Docker).
2. When prompted, set `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD`, `HR_EMAIL`, `HR_PASSWORD` and `APP_BASE_URL` (your Netlify site URL, e.g. `https://ctruh-assess.netlify.app`; exam links are built from it).
3. The container runs `prisma migrate deploy` on every start, creating the tables in Supabase on the first deploy. Check `https://<service>.onrender.com/api/health`.
4. Copy the generated `SESSION_SECRET` from Render's environment tab; Netlify needs the same value.

**3. Frontend on Netlify**
1. **Add new site → Import from Git**, same repo. `netlify.toml` sets the build.
2. Environment variables (Site configuration → Environment variables):

| Name | Value |
| --- | --- |
| `BACKEND_URL` | `https://<service>.onrender.com` (no trailing slash; needed at build time) |
| `SESSION_SECRET` | same value as Render |
| `APP_BASE_URL` | the Netlify site URL |

Do not set `DATABASE_URL` on Netlify. Redeploy after changing `BACKEND_URL`.

**4. Auto-submit when the candidate closes the tab.** Expired attempts are submitted on any request for that candidate and whenever HR opens a page. To also catch them in the background, call this every few minutes from any scheduler (Render Cron Job, cron-job.org):
`curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://<service>.onrender.com/api/cron/sweep`

Notes: keep the Render web service on a paid plan (free instances sleep and respond slowly after idle); the HR session and candidate cookies are signed with `SESSION_SECRET`, so Netlify and Render must share it; the Render service also serves the pages, but only the API is used there.

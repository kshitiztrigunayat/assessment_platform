# Ctruh Assessment Platform

Internal app for HR to run timed MCQ aptitude tests for new joiners and see auto-graded results.
One Next.js (App Router, TypeScript, Tailwind) codebase, one PostgreSQL database via Prisma.
The full spec is in [Ctruh Assessment Platform — Claude Code Handoff.md](<./Ctruh Assessment Platform — Claude Code Handoff.md>).

## Run locally

```bash
cd backend
cp .env.example .env          # then edit HR_EMAIL, HR_PASSWORD, SESSION_SECRET
docker compose up -d db       # Postgres on :5432
npm install
npx prisma migrate dev        # creates the tables
npx prisma db seed            # optional: sample role, 10 questions, 3 candidates (links are printed)
npm run dev                   # API on http://localhost:3000 (UI: see below)
```

Log in at `/login` with `HR_EMAIL` / `HR_PASSWORD`.

### Environment variables

The database is a single PostgreSQL `DATABASE_URL`. Use `npm run db:deploy` / `npm run db:migrate`.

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

## Structure & deploy

- `backend/`: API (Next.js route handlers + Prisma). `frontend/`: Vite + React single-page app (builds to `frontend/dist/index.html`). `deploy/`: nginx and CloudFront configs.
- Local: `cd backend && npm run dev` (API on :3000) and `cd frontend && npm install && npm run dev` (UI on :5173).
- AWS: see [DEPLOYMENT.md](DEPLOYMENT.md).

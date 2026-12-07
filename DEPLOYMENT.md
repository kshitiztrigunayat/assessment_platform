# Deployment guide (AWS)

The app is **one Next.js container** (pages + API + grading) backed by **PostgreSQL**. No other services are needed.

```
Browser ─► ALB (HTTPS) ─► ECS Fargate / App Runner / EC2 (this container, port 3000) ─► RDS PostgreSQL
                                     ▲
                    EventBridge schedule ─► POST /api/cron/sweep (every 5 min)
```

## 1. Database: RDS PostgreSQL
- Create an RDS (or Aurora) **PostgreSQL 14+** instance with an empty database, e.g. `assessment`.
- Security group: allow inbound 5432 from the app's security group only.
- Connection string: `postgresql://USER:PASSWORD@<rds-endpoint>:5432/assessment?sslmode=require`
  (URL-encode special characters in the password, e.g. `@` → `%40`).
- Tables are created automatically: the container runs `prisma migrate deploy` on every start.

## 2. Environment variables (ECS task definition / App Runner config / Secrets Manager)

| Name | Required | Value |
| --- | --- | --- |
| `DATABASE_URL` | yes | RDS connection string above |
| `HR_EMAIL` | yes | HR login email (comma-separated list allowed) |
| `HR_PASSWORD` | yes | HR password (or comma-separated list matching `HR_EMAIL` by position) |
| `SESSION_SECRET` | yes | 32+ random chars: `openssl rand -base64 32`. Identical on every instance. |
| `APP_BASE_URL` | yes | Public HTTPS URL, e.g. `https://assess.example.com` (exam links are built from it) |
| `CRON_SECRET` | yes | Random string protecting the sweep endpoint |
| `PORT` | no | default 3000 |

Keep `DATABASE_URL`, `HR_PASSWORD`, `SESSION_SECRET`, `CRON_SECRET` in Secrets Manager / SSM.

## 3. Build and run the image
```bash
docker build -t assessment-platform .
aws ecr get-login-password --region <region> | docker login --username AWS --password-stdin <acct>.dkr.ecr.<region>.amazonaws.com
docker tag assessment-platform:latest <acct>.dkr.ecr.<region>.amazonaws.com/assessment-platform:latest
docker push <acct>.dkr.ecr.<region>.amazonaws.com/assessment-platform:latest
```
- Run as an ECS Fargate or App Runner service from that image, container port **3000**, 0.5 vCPU / 1 GB or more.
- Put it behind an ALB (or App Runner's URL) with an ACM HTTPS certificate. Candidate exams need HTTPS.
- **Health check path:** `/api/health` (200 when the DB is reachable).
- First start applies migrations; allow a ~60 s start period.

## 4. Auto-submit scheduler
Create an EventBridge Scheduler rule (rate 5 minutes) that calls:
```
POST https://<APP_BASE_URL>/api/cron/sweep
Authorization: Bearer <CRON_SECRET>
```
It submits timed-out attempts when candidates close their tab. The app works without it, but background submission is delayed.

## 5. Optional: sample data
One-off task with the same image: `npx tsx prisma/seed.ts` (needs `DATABASE_URL`). Creates a sample "3D Artist" role, 10 questions and 3 demo candidates. Skip in production.

## 6. Verify
1. `GET /api/health` → `{"ok":true}`
2. Open `/login` and sign in with `HR_EMAIL` / `HR_PASSWORD`.

## Local smoke test of the whole stack
`docker compose up --build` → http://localhost:3000 (bundled Postgres, demo credentials).

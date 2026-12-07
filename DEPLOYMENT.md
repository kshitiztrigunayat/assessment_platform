# Deployment guide (AWS)

Two parts, served from **one domain** (`https://assessment.ctruh.com`):

| Part | What | Where |
| --- | --- | --- |
| **Frontend** | Static single-page app: `frontend/dist/index.html` + `assets/` + `templates/` | S3 + CloudFront (or nginx) |
| **Backend API** | Node container (`/api/*`: login, exams, grading) from `backend/` | ECS Fargate / App Runner / EC2 behind an ALB |
| **Database** | PostgreSQL 14+ | RDS |

```
                        ┌─ default (/, /hr, /login, /t/...) ─► S3 bucket (frontend/dist/)
Browser ─► CloudFront ──┤
 (assessment.ctruh.com) └─ /api/*  ─────────────────────────► ALB ─► backend container :3000 ─► RDS PostgreSQL
                                                  EventBridge (5 min) ─► POST /api/cron/sweep
```
Both must share the domain so the login cookie is first-party (no CORS setup).

## 1. Database (RDS PostgreSQL)
- Empty database, e.g. `assessment`. Security group: allow 5432 only from the backend's security group.
- `DATABASE_URL=postgresql://USER:PASSWORD@<rds-endpoint>:5432/assessment?sslmode=require` (URL-encode special characters in the password).
- Tables are created automatically: the backend container runs `prisma migrate deploy` at every start.

## 2. Backend API
Build and push (from `backend/`):
```bash
docker build -t assessment-backend backend/
aws ecr get-login-password --region <region> | docker login --username AWS --password-stdin <acct>.dkr.ecr.<region>.amazonaws.com
docker tag assessment-backend:latest <acct>.dkr.ecr.<region>.amazonaws.com/assessment-backend:latest
docker push <acct>.dkr.ecr.<region>.amazonaws.com/assessment-backend:latest
```
Run it as an ECS Fargate / App Runner service: container port **3000**, 0.5 vCPU / 1 GB or more, health check `GET /api/health`, ~60 s start period. Environment variables: see `DEPLOYMENT_HANDOFF.md`.

## 3. Frontend (static)
Build with `cd frontend && npm ci && npm run build`, then upload the **contents** of `frontend/dist/` (so `index.html` is at the bucket root):
```bash
aws s3 sync frontend/dist/ s3://<bucket>/ --delete
aws s3 cp frontend/dist/index.html s3://<bucket>/index.html --cache-control "no-cache"
```
(`assets/*` are fingerprinted and can be cached for a year.)

## 4. CloudFront (one domain for both)
1. Origin 1: the S3 bucket (Origin Access Control). Origin 2: the backend ALB.
2. **Default behavior** → S3. Attach `deploy/cloudfront-spa-function.js` as a *viewer-request* CloudFront Function on this behavior only. It serves `index.html` for app routes (`/hr`, `/login`, `/t/<slug>/exam` …).
3. **Behavior `/api/*`** → ALB origin. Cache policy: *CachingDisabled*. Origin request policy: *AllViewer* (forwards cookies, headers, query strings). Allowed methods: all (GET, POST, DELETE …).
4. Do **not** use CloudFront "custom error responses" for the SPA fallback (it would also rewrite API 404s). The function above handles it.
5. Alternate domain name `assessment.ctruh.com`, ACM certificate (in us-east-1), Route 53 alias to the distribution.

*No CloudFront?* `deploy/nginx.conf` does the same job on one host (static files + `/api/` proxy + SPA fallback).

## 5. Auto-submit scheduler
EventBridge Scheduler, every 5 minutes:
```
POST https://assessment.ctruh.com/api/cron/sweep
Authorization: Bearer <CRON_SECRET>
```
Submits timed-out attempts when candidates close their tab. Optional but recommended.

## 6. Verify
1. `https://assessment.ctruh.com/api/health` → `{"ok":true}`
2. `https://assessment.ctruh.com/login` loads, HR can sign in.
3. Refresh on `/hr` (deep link) still loads the app, not an error page.

## Local development
```bash
cd backend && docker compose up --build     # Postgres + API on :3000
cd frontend && npm install && npm run dev   # http://localhost:5173, /api proxied to :3000
```

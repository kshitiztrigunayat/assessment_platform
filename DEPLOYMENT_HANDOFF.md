# Ctruh Assessment Platform: Deployment Handoff

For: the deployment team. Full steps are in [DEPLOYMENT.md](DEPLOYMENT.md); this page is the checklist and the environment details to configure.

## What you are deploying
| Item | Detail |
| --- | --- |
| Artifact | `assessment-platform-aws.zip` (source + Dockerfile). Build the image from the `Dockerfile` in the zip. |
| App | Single Next.js 16 container (pages + API + grading), Node 22, listens on port **3000** |
| Database | PostgreSQL 14+ (AWS RDS / Aurora PostgreSQL). Tables are created automatically on container start (`prisma migrate deploy`). |
| Health check | `GET /api/health` → `200 {"ok":true}` (503 if the DB is unreachable) |
| Scheduler | POST `/api/cron/sweep` every 5 minutes with `Authorization: Bearer <CRON_SECRET>` |
| HTTPS | Required (ALB + ACM certificate, or App Runner's HTTPS URL) |

## Environment variables to add to the service

| Variable | Required | Secret | Example / how to generate |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | yes | `postgresql://<user>:<password>@<rds-endpoint>:5432/assessment?sslmode=require` (URL-encode special characters in the password) |
| `HR_EMAIL` | yes | no | HR login email. Comma-separated list allowed, e.g. `hr@ctruh.com,lead@ctruh.com` |
| `HR_PASSWORD` | yes | yes | One shared password, or a comma-separated list matching `HR_EMAIL` by position. Do **not** use `change-me`. |
| `SESSION_SECRET` | yes | yes | 32+ random characters: `openssl rand -base64 32`. Must be the same on every running task. Changing it signs everyone out. |
| `APP_BASE_URL` | yes | no | Final public URL with no trailing slash, e.g. `https://assess.ctruh.com`. Candidate exam links are built from this. |
| `CRON_SECRET` | yes | yes | Random string: `openssl rand -hex 24`. Used by the scheduler call above. |
| `PORT` | no | no | Defaults to `3000` |
| `NODE_ENV` | no | no | Set to `production` inside the image already |

Put the secret ones in AWS Secrets Manager or SSM Parameter Store and inject them into the task definition. Do not commit them or bake them into the image.

## Infrastructure checklist
- [ ] RDS PostgreSQL instance and an empty database (e.g. `assessment`); automated backups on
- [ ] DB security group allows port 5432 only from the app's security group
- [ ] ECR repository; image built from the zip and pushed
- [ ] ECS Fargate or App Runner service: port 3000, 0.5 vCPU / 1 GB minimum, health check `/api/health`, ~60 s start period
- [ ] Load balancer with HTTPS certificate; DNS pointing at it; `APP_BASE_URL` set to that same URL
- [ ] Secrets stored and mapped to the variables above
- [ ] EventBridge Scheduler rule (every 5 min) calling `/api/cron/sweep`
- [ ] Outbound access from the task to RDS (same VPC / subnets)

## Smoke test after deploy
1. `curl https://<APP_BASE_URL>/api/health` returns `{"ok":true}`
2. Open `/login` and sign in with `HR_EMAIL` / `HR_PASSWORD`
3. Create a role and invite a test candidate; open the exam link in a private window
4. `curl -X POST -H "Authorization: Bearer <CRON_SECRET>" https://<APP_BASE_URL>/api/cron/sweep` returns `{"ok":true}`

## Notes
- Run more than one task if you like; sessions are signed cookies, so no sticky sessions are needed as long as `SESSION_SECRET` matches.
- The sample seed (`npx tsx prisma/seed.ts`) is for demos only; skip it in production.
- Rolling back: redeploy the previous image. Migrations only add to the schema.

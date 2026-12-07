# Ctruh Assessment Platform — Claude Code Handoff

Dec 7, 2026 · @Kshitiz Trigunayat

## Overview

Build a simple internal web app that lets the Ctruh HR team run timed MCQ aptitude tests for new joiners, then see auto-graded results. The app has exactly two faces: an HR admin area and a candidate exam page.

**Guiding principle: keep it simple.** One codebase, one database, no SSO, no email sending, no user management. When a choice is unclear, pick the smaller option and leave a TODO.

**What the app does, end to end:**

1. HR logs in, picks a role and uploads (or reuses) that role's question bank from Excel.
2. HR reviews and approves the questions, then uploads an Excel of candidates.
3. The app makes one unique exam link per candidate and lets HR export the links as Excel. HR shares the links themselves.
4. The candidate opens their link, confirms their identity, grants camera and screen access, and takes the timed exam.
5. On submit, the app grades the answers and shows HR a full report.

## Users and access

| User | How they get in | What they can do |
| --- | --- | --- |
| HR team | Email + password, hardcoded, checked on the server. No SSO, no sign-up, no password reset. | Everything under `/hr`: roles, question banks, candidates, links, results |
| Candidate | Their own exam URL, `/t/<slug>`. No account, no password. | Only their own exam, once |

**HR login**

- Credentials live in environment variables, `HR_EMAIL` and `HR_PASSWORD`, not in source code. "Hardcoded" means fixed config, not a users table.
- One shared HR login is enough. If more than one is needed later, allow a comma-separated list in `HR_EMAIL`.
- On success, set a signed, httpOnly session cookie (8-hour expiry). Middleware protects every `/hr/*` page and `/api/hr/*` route.
- Compare passwords in constant time. Rate-limit login to 5 tries per minute per IP.

**Candidate identity**

- The slug is the candidate's identity. Format: `<first-name>-<last-name>-<role>-<6 random chars>`, lowercased and URL-safe, for example `priya-sharma-3d-artist-k7f2qx`.
- The random suffix stops people guessing other candidates' links. Slugs must be unique.
- Before the exam starts, the candidate types their name and email. The server checks them against the record for that slug (see Candidate flow).

## Tech stack and project setup

Use one full-stack Next.js app. These are defaults; swap any of them if the team already has a preference.

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js (App Router) + TypeScript | HR pages, candidate pages and API in one repo |
| Styling | Tailwind CSS + shadcn/ui | Fast, clean UI with no design work |
| Database | PostgreSQL via Prisma, running locally for now | Runs in Docker on the developer's machine. Plain Postgres keeps the later move to AWS (RDS) simple |
| Excel | SheetJS (`xlsx`) | Parse uploads and generate exports in the browser or server |
| Session | `jose` (signed JWT in an httpOnly cookie) | No auth library needed for one hardcoded login |
| Hosting | Local only for now. Production moves to AWS later | Keep the app portable: no host-specific features, and include a Dockerfile |

**Environment variables**

```
DATABASE_URL=     # postgresql://postgres:postgres@localhost:5432/assessment
HR_EMAIL=
HR_PASSWORD=
SESSION_SECRET=   # 32+ random chars
APP_BASE_URL=     # used to build candidate links, http://localhost:3000 for now
```

**Repo deliverables**

- `README.md` with setup, env vars and how to run locally. Include a \`docker-compose.yml\` that starts Postgres, so \`docker compose up -d\`, \`npx prisma migrate dev\` and \`npm run dev\` are all it takes.
- `prisma/seed.ts` that creates one sample role, a 10-question bank and 3 candidates.
- Downloadable Excel templates for the question bank and candidate list, served from `/templates/`.

## HR flow: setting up the exam

HR sets up one exam per role. The same question bank is reused for every later batch of candidates for that role.

1. **Select the role.** The dashboard lists existing roles in a dropdown, with an "Add new role" option (role name only).
2. **Branch on whether the role already has a question bank.**
   - **First test for this role:** show an "Add question bank" screen. HR uploads the question Excel and enters the total exam time in minutes. Parse it, validate every row, and show row-level errors before saving.
   - **Earlier test already set up:** load the existing bank. Offer "Replace question bank" as a secondary action.
3. **Review screen.** Show every question with its options, the correct answer highlighted, marks per question, total marks and total time.
4. **HR approves.** Mark the bank as approved. Candidates can only be added to an approved bank.
5. **Upload candidates.** The screen now asks for the candidate Excel (name, email). Show a preview table with errors (missing email, invalid email, duplicate email in this role) before saving.
6. **Generate links.** Create one candidate record and slug per row. Show a table of name, email, role, link and status, with a copy button per link.
7. **Export.** An "Export links" button downloads an Excel of name, email, role and link. HR shares the links by email or chat themselves.

**Rules**

- Replacing a bank creates a new bank version. Candidates already invited keep the version they were given, so their reports stay correct.
- HR can add more candidates to an approved bank at any time by uploading another candidate Excel.
- HR can delete a candidate who has not started, and can reset a candidate's attempt (clears answers, back to Invited).

## Candidate flow

The candidate needs only their link. Every step is checked on the server, so refreshing or opening a later URL directly never skips a step.

1. **Open the link** `/t/<slug>`. If the slug does not exist, show the "wrong URL" message from step 3. If the exam is already submitted, show "You have already submitted this exam."
2. **Enter name and email.** A simple form with two fields.
3. **Identity check.** The server compares the typed details with the candidate record for that slug.
   - Email must match exactly (trimmed, case-insensitive). Name must match after trimming, lowercasing and collapsing spaces.
   - **No match:** show a popup: "This link doesn't match your details. Please check with HR." Allow retries, but lock the link for 15 minutes after 5 failed tries.
   - **Match:** set a short-lived candidate cookie tied to this slug, then go to instructions.
4. **Instructions page.** Show role, number of questions, total marks, time limit and the rules (one attempt, timer keeps running if you leave, auto-submit at zero). A "Start now" button.
5. **Permissions popup.** On "Start now", request camera (`getUserMedia`) and screen share (`getDisplayMedia`). The exam starts only when both are granted. If denied, explain how to allow access and offer "Try again". Nothing from the camera or screen is recorded, uploaded or stored: the streams are only watched to check they are still on. During the exam, listen for each track's \`ended\` event (covers "Stop sharing", a closed camera or an unplugged device) and send it to \`POST /api/t/\[slug\]/event\` with its type and time.
6. **Exam screen.** The timer starts on the server when the exam loads for the first time (`startedAt`).
   - Right side panel: time left, a small live camera preview, and a question navigator (numbered buttons showing answered / unanswered).
   - Main area: one question at a time with its options as radio buttons, plus Previous and Next.
   - Save each answer to the server as soon as it is picked, so a refresh or crash loses nothing.
   - When the timer reaches zero, auto-submit.
7. **Submit.** A "Submit exam" button opens a confirmation dialog showing how many questions are unanswered. On confirm, submit and show a thank-you page. The link then shows only the "already submitted" message.

## Evaluation and reports

Grading runs on the server the moment an exam is submitted, by the candidate or by the timer. It compares each saved answer with the correct option from the question bank. A correct answer earns that question's marks; a wrong or blank answer earns 0.

**Role results page (`/hr/roles/[id]`)**

| Column | Notes |
| --- | --- |
| Name, email | From the candidate upload |
| Status | Invited, In progress, Submitted |
| Score | e.g. 34 / 50 |
| Percentage | Score ÷ total marks |
| Time taken | Submitted time minus start time |
| Submitted at | Date and time, IST |

Sortable by score. An "Export results" button downloads this table as Excel.

**Candidate report page (`/hr/candidates/[id]`)**

- Header: name, email, role, score, percentage, time taken, started and submitted times.
- Every question: the text, the candidate's answer, the correct answer, and correct / wrong / unanswered with marks earned.
- Whether the exam was submitted by the candidate or auto-submitted at time-out, and how many times the camera or screen share was closed, with the times.

## Excel formats

Read the first sheet of each upload. Match headers case-insensitively and ignore extra columns and blank rows.

**Question bank upload** (one row per question, single correct answer)

```csv
Question,Option A,Option B,Option C,Option D,Correct Answer,Marks
What is 15% of 200?,20,25,30,35,C,2
"Which number comes next: 2, 6, 12, 20, ?",28,30,32,36,B,2
Which word is the odd one out?,Apple,Banana,Carrot,Mango,C,1
"If all designers are creative, and Asha is a designer, then:",Asha is creative,Asha is not creative,Cannot be determined,,A,2
```

- Options are free text: words, full sentences or numbers, stored and shown exactly as typed. Options A and B are required; C and D are optional (allow 2 to 4 options). Long options must wrap cleanly on the exam screen.
- `Correct Answer` is a letter (A to D) that points to a filled option.
- `Marks` is a positive whole number. Default to 1 if blank.
- Total time is entered on screen at upload (minutes), not in the sheet.

**Candidate upload**

```csv
Name,Email
Priya Sharma,priya.sharma@example.com
Rahul Verma,rahul.v@example.com
```

**Links export** (generated by the app)

```csv
Name,Email,Role,Exam Link
Priya Sharma,priya.sharma@example.com,3D Artist,https://assess.ctruh.com/t/priya-sharma-3d-artist-k7f2qx
```

## Data model

Five tables. Prisma-style sketch:

```prisma
model Role {
  id        String   @id @default(cuid())
  name      String   @unique
  banks     QuestionBank[]
  createdAt DateTime @default(now())
}

model QuestionBank {
  id              String    @id @default(cuid())
  roleId          String
  role            Role      @relation(fields: [roleId], references: [id])
  version         Int                       // 1, 2, 3 per role
  durationMinutes Int
  isActive        Boolean   @default(true)  // only one active bank per role
  approvedAt      DateTime?
  questions       Question[]
  candidates      Candidate[]
  createdAt       DateTime  @default(now())
}

model Question {
  id            String   @id @default(cuid())
  bankId        String
  bank          QuestionBank @relation(fields: [bankId], references: [id])
  order         Int
  text          String
  options       Json                // free-text strings, e.g. ["Apple", "Banana", "Carrot", "Mango"]
  correctOption Int                 // 0-based index into options
  marks         Int      @default(1)
}

model Candidate {
  id            String    @id @default(cuid())
  name          String
  email         String
  slug          String    @unique
  bankId        String
  bank          QuestionBank @relation(fields: [bankId], references: [id])
  status        Status    @default(INVITED)
  startedAt     DateTime?
  submittedAt   DateTime?
  autoSubmitted Boolean   @default(false)
  score         Int?
  maxScore      Int?
  interruptions Json      @default("[]")  // [{ type: "camera" | "screen", at }] — no media stored
  failedChecks  Int       @default(0)
  lockedUntil   DateTime?
  answers       Answer[]
  createdAt     DateTime  @default(now())
  @@unique([bankId, email])
}

model Answer {
  candidateId    String
  questionId     String
  selectedOption Int?
  updatedAt      DateTime @updatedAt
  @@id([candidateId, questionId])
}

enum Status { INVITED IN_PROGRESS SUBMITTED }
```

The role of a candidate comes through their bank (`candidate.bank.role`).

## Routes and API

**Pages**

| Route | Who | Purpose |
| --- | --- | --- |
| `/login` | HR | Email + password form |
| `/hr` | HR | Dashboard: roles list, add role, counts per status |
| `/hr/roles/[id]` | HR | Question bank (upload, review, approve, replace), candidate upload, links table and export, results table and export |
| `/hr/candidates/[id]` | HR | One candidate's full report |
| `/t/[slug]` | Candidate | Name + email check |
| `/t/[slug]/instructions` | Candidate | Rules and "Start now" |
| `/t/[slug]/exam` | Candidate | Permissions popup, then the exam |
| `/t/[slug]/done` | Candidate | Thank-you message |

**API (route handlers or server actions)**

| Method + path | What it does |
| --- | --- |
| `POST /api/auth/login`, `POST /api/auth/logout` | HR session |
| `GET/POST /api/hr/roles` | List or create roles |
| `POST /api/hr/roles/[id]/bank` | Upload parsed questions + duration; creates a new bank version |
| `POST /api/hr/banks/[id]/approve` | Approve a bank |
| `POST /api/hr/banks/[id]/candidates` | Bulk-create candidates and slugs |
| `DELETE /api/hr/candidates/[id]`, `POST /api/hr/candidates/[id]/reset` | Remove or reset a candidate |
| `POST /api/t/[slug]/verify` | Check name + email, set candidate cookie |
| `POST /api/t/[slug]/start` | Set `startedAt` once; return questions without answers and the deadline |
| `PUT /api/t/[slug]/answer` | Save one answer `{questionId, selectedOption}` |
| `POST /api/t/[slug]/submit` | Grade and lock the attempt |

Excel parsing can happen in the browser with SheetJS; the server must still validate the JSON it receives.

## Security and edge cases

**Must-haves**

- **Never send correct answers to the candidate's browser.** Strip `correctOption` from every candidate API response.
- **The server owns the clock.** Deadline = `startedAt + durationMinutes`. Reject answer saves after the deadline (allow 5 seconds of grace). The client timer is display only.
- **Auto-submit even if the tab is closed.** On any request for that candidate after the deadline, grade and submit first. Also add a small cron or on-load sweep of `/hr` pages that submits expired in-progress attempts.
- **One attempt only.** Once submitted, every candidate route shows the "already submitted" message. Only HR reset can reopen it.
- Every candidate route after verification requires the candidate cookie for that exact slug.
- Every `/hr` route and `/api/hr` route requires the HR session.

**Edge cases to handle**

| Case | Expected behaviour |
| --- | --- |
| Candidate refreshes mid-exam | Same question set, saved answers restored, timer continues from the server deadline |
| Candidate opens the link on a second device | Allowed after re-verifying; same attempt and deadline |
| Camera or screen share closed mid-exam | Show a blocking overlay until access is granted again; timer keeps running; the closure is logged for HR |
| Bank replaced while candidates are mid-exam | No effect: they stay on their own bank version |
| Same email uploaded twice for one role | Rejected in the upload preview |
| Slug collision | Regenerate the random suffix |
| Excel row with bad data | Show the row number and the reason; save nothing until fixed |

## Out of scope for v1

- SSO, HR sign-up, password reset, multiple HR accounts with permissions
- Sending emails or invites from the app
- Recording, uploading or storing any camera or screen output (the app only checks whether they are still on)
- Question types other than single-answer MCQ; negative marking; question shuffling
- Candidate-facing results

## Build order

1. Scaffold Next.js, Tailwind, Prisma; schema and seed script.
2. HR login, session cookie and middleware.
3. Roles + question bank upload, validation, review and approve.
4. Candidate upload, slug generation, links table and Excel export.
5. Candidate verify page and instructions page.
6. Exam screen: permissions, server timer, one question at a time, autosave, submit, auto-submit.
7. Grading, role results table, candidate report, results export.
8. Edge cases, README, Excel templates.

## Acceptance criteria

- [ ] HR can log in with the env credentials; wrong credentials are rejected; `/hr` redirects to `/login` without a session.
- [ ] Uploading a valid question Excel shows the review screen with correct totals; an invalid row shows its row number and reason.
- [ ] Selecting a role that already has a bank loads it without a new upload.
- [ ] Uploading 3 candidates creates 3 unique links, and the export Excel opens with those links.
- [ ] A link with wrong name or email shows the "check with HR" popup; correct details reach the instructions page.
- [ ] The exam does not start until camera and screen access are granted.
- [ ] Refreshing mid-exam keeps answers and the remaining time.
- [ ] The exam auto-submits at zero, even if the candidate closed the tab.
- [ ] Correct answers never appear in any candidate network response.
- [ ] After submit, HR sees the right score, and the per-question report matches the answer key.
- [ ] A submitted link cannot be used again.

## Open questions

- For the later AWS move: which services (for example App Runner or EC2, plus RDS), and on what domain?
- Should questions or options be shuffled per candidate?
- Is negative marking ever needed?
- Should we log tab switches or full-screen exits and show the count in the report?
- Should HR be able to edit a single question in the app, or only by re-uploading Excel?
- Is a pass mark needed per role (shown as Pass / Fail in results)?

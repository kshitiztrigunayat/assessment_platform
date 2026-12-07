import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db } from "./db";
import { candCookie, readToken } from "./session";
import { markFor } from "./marking";

export const GRACE_MS = 5000;

export type Interruption = { type: "camera" | "screen"; at: string };

export const deadlineOf = (c: { startedAt: Date | null; bank: { durationMinutes: number } }) =>
  c.startedAt ? new Date(c.startedAt.getTime() + c.bank.durationMinutes * 60_000) : null;

/** Grade and lock an attempt. Safe to call twice: only the first call wins. */
export async function gradeAndSubmit(candidateId: string, auto: boolean) {
  return db.$transaction(async (tx) => {
    const c = await tx.candidate.findUnique({
      where: { id: candidateId },
      include: { bank: { include: { questions: true } }, answers: true },
    });
    if (!c || c.status === "SUBMITTED") return c;
    const picked = new Map(c.answers.map((a) => [a.questionId, a.selectedOption]));
    let score = 0;
    const maxScore = c.bank.questions.length; // +1 per question at best
    for (const q of c.bank.questions) score += markFor(picked.get(q.id), q.correctOption);
    const now = new Date();
    const deadline = deadlineOf(c);
    const expired = !!deadline && now >= deadline;
    const isAuto = auto || expired;
    return tx.candidate.update({
      where: { id: c.id },
      data: {
        status: "SUBMITTED",
        submittedAt: expired && deadline ? deadline : now, // timed-out attempts are stamped at the deadline
        autoSubmitted: isAuto,
        score,
        maxScore,
      },
      include: { bank: { include: { questions: true } }, answers: true },
    });
  });
}

/** Load a candidate; if their time is up (plus grace), submit first. */
export async function loadCandidate(where: { slug: string } | { id: string }, graceMs = 0) {
  const c = await db.candidate.findUnique({ where, include: { bank: { include: { role: true } } } });
  if (!c) return null;
  if (c.status === "IN_PROGRESS") {
    const d = deadlineOf(c);
    if (d && Date.now() > d.getTime() + graceMs) {
      await gradeAndSubmit(c.id, true);
      return db.candidate.findUnique({ where, include: { bank: { include: { role: true } } } });
    }
  }
  return c;
}

/** Submit every expired in-progress attempt (candidate closed the tab). Runs on HR page loads. */
// TODO: also call this from a cron (e.g. a scheduled hit on an HR-only endpoint) once deployed.
export async function sweepExpired() {
  const open = await db.candidate.findMany({
    where: { status: "IN_PROGRESS" },
    include: { bank: { select: { durationMinutes: true } } },
  });
  const now = Date.now();
  for (const c of open) {
    const d = deadlineOf(c);
    if (d && now >= d.getTime()) await gradeAndSubmit(c.id, true);
  }
}

/** Route-handler guard: the candidate cookie must belong to this exact slug. */
export async function candidateGuard(slug: string, graceMs = 0) {
  const jar = await cookies();
  const tok = await readToken(jar.get(candCookie(slug))?.value);
  if (!tok || tok.slug !== slug) return { error: NextResponse.json({ error: "Please verify your details again." }, { status: 401 }) };
  const c = await loadCandidate({ slug }, graceMs);
  if (!c) return { error: NextResponse.json({ error: "Not found" }, { status: 404 }) };
  return { candidate: c };
}

export const submittedResponse = () => NextResponse.json({ error: "submitted" }, { status: 409 });

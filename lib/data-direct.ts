// Database-backed data loaders. Only the backend (and local dev) import this file.
// Everything returned is JSON-safe (dates as ISO strings) so the same shapes can travel over the API.
import { db } from "./db";
import { loadCandidate, sweepExpired, type Interruption } from "./exam";

const baseUrl = () => (process.env.APP_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export async function dashboard() {
  await sweepExpired();
  const roles = await db.role.findMany({
    orderBy: { name: "asc" },
    include: { banks: { select: { isActive: true, approvedAt: true, version: true, candidates: { select: { status: true } } } } },
  });
  return roles.map((r) => {
    const cands = r.banks.flatMap((b) => b.candidates);
    const active = r.banks.find((b) => b.isActive);
    return {
      id: r.id,
      name: r.name,
      bank: !active ? "No question bank" : active.approvedAt ? `v${active.version} approved` : `v${active.version} awaiting approval`,
      invited: cands.filter((c) => c.status === "INVITED").length,
      inProgress: cands.filter((c) => c.status === "IN_PROGRESS").length,
      submitted: cands.filter((c) => c.status === "SUBMITTED").length,
    };
  });
}
export type DashboardRow = Awaited<ReturnType<typeof dashboard>>[number];

export async function rolePage(id: string) {
  await sweepExpired();
  const role = await db.role.findUnique({
    where: { id },
    include: {
      banks: {
        orderBy: { version: "desc" },
        include: { questions: { orderBy: { order: "asc" } }, candidates: { orderBy: { createdAt: "asc" }, include: { bank: { select: { version: true } } } } },
      },
    },
  });
  if (!role) return null;
  const active = role.banks.find((b) => b.isActive) ?? null;
  const candidates = role.banks.flatMap((b) => b.candidates).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  return {
    role: { id: role.id, name: role.name },
    bank: active && {
      id: active.id, version: active.version, durationMinutes: active.durationMinutes,
      approvedAt: active.approvedAt?.toISOString() ?? null,
      questions: active.questions.map((q) => ({ order: q.order, text: q.text, options: q.options as string[], correctOption: q.correctOption })),
    },
    approvedBankId: active && active.approvedAt ? active.id : null,
    candidates: candidates.map((c) => ({
      id: c.id, name: c.name, email: c.email, status: c.status, link: `${baseUrl()}/t/${c.slug}`, bankVersion: c.bank.version,
      score: c.score, maxScore: c.maxScore,
      startedAt: c.startedAt?.toISOString() ?? null, submittedAt: c.submittedAt?.toISOString() ?? null,
    })),
  };
}
export type RolePageData = NonNullable<Awaited<ReturnType<typeof rolePage>>>;

export async function candidateReport(id: string) {
  const c = await loadCandidate({ id }); // submits first if their time ran out
  if (!c) return null;
  const [questions, answers] = await Promise.all([
    db.question.findMany({ where: { bankId: c.bankId }, orderBy: { order: "asc" } }),
    db.answer.findMany({ where: { candidateId: c.id } }),
  ]);
  const picked = new Map(answers.map((a) => [a.questionId, a.selectedOption]));
  return {
    id: c.id, name: c.name, email: c.email, status: c.status,
    roleId: c.bank.roleId, roleName: c.bank.role.name, bankVersion: c.bank.version,
    score: c.score, maxScore: c.maxScore, autoSubmitted: c.autoSubmitted,
    startedAt: c.startedAt?.toISOString() ?? null, submittedAt: c.submittedAt?.toISOString() ?? null,
    interruptions: (Array.isArray(c.interruptions) ? c.interruptions : []) as Interruption[],
    questions: questions.map((q) => ({
      id: q.id, order: q.order, text: q.text, options: q.options as string[], correctOption: q.correctOption, selected: picked.get(q.id) ?? null,
    })),
  };
}
export type CandidateReportData = NonNullable<Awaited<ReturnType<typeof candidateReport>>>;

/** Candidate-facing state. Without `verified`, reveals only whether the link exists / is already submitted. */
export async function candidateState(slug: string, verified: boolean) {
  const c = await loadCandidate({ slug });
  if (!c) return { found: false as const };
  if (!verified) return { found: true as const, status: c.status === "SUBMITTED" ? ("SUBMITTED" as const) : ("OPEN" as const) };
  const questionCount = await db.question.count({ where: { bankId: c.bankId } });
  return {
    found: true as const, status: c.status, name: c.name, roleName: c.bank.role.name, minutes: c.bank.durationMinutes, questionCount,
  };
}
export type CandidateStateData = Awaited<ReturnType<typeof candidateState>>;

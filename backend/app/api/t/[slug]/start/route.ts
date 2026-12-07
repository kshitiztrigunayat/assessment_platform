import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { candidateGuard, deadlineOf, submittedResponse } from "@/lib/exam";

// Sets startedAt exactly once, then returns the questions (WITHOUT correct answers), saved answers and the deadline.
export async function POST(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = await candidateGuard(slug);
  if (g.error) return g.error;
  let c = g.candidate;
  if (c.status === "SUBMITTED") return submittedResponse();

  if (c.status === "INVITED") {
    // Atomic: if two requests race, only one sets startedAt.
    await db.candidate.updateMany({ where: { id: c.id, status: "INVITED" }, data: { status: "IN_PROGRESS", startedAt: new Date() } });
    const fresh = await db.candidate.findUnique({ where: { id: c.id }, include: { bank: { include: { role: true } } } });
    if (!fresh) return NextResponse.json({ error: "Not found" }, { status: 404 });
    c = fresh;
  }

  const [questions, answers] = await Promise.all([
    db.question.findMany({ where: { bankId: c.bankId }, orderBy: { order: "asc" }, select: { id: true, order: true, text: true, options: true } }),
    db.answer.findMany({ where: { candidateId: c.id } }),
  ]);
  return NextResponse.json({
    questions,
    answers: Object.fromEntries(answers.filter((a) => a.selectedOption != null).map((a) => [a.questionId, a.selectedOption])),
    deadline: deadlineOf(c)!.toISOString(),
    serverNow: new Date().toISOString(),
  });
}

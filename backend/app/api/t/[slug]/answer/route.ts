import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { GRACE_MS, candidateGuard, submittedResponse } from "@/lib/exam";

export async function PUT(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = await candidateGuard(slug, GRACE_MS); // 5s grace after the deadline
  if (g.error) return g.error;
  const c = g.candidate;
  if (c.status === "SUBMITTED") return submittedResponse();
  if (c.status !== "IN_PROGRESS") return NextResponse.json({ error: "Exam not started" }, { status: 409 });

  const body = await req.json().catch(() => ({}));
  const { questionId, selectedOption } = body as { questionId?: unknown; selectedOption?: unknown };
  if (typeof questionId !== "string") return NextResponse.json({ error: "Invalid question" }, { status: 400 });
  const q = await db.question.findFirst({ where: { id: questionId, bankId: c.bankId } });
  if (!q) return NextResponse.json({ error: "Invalid question" }, { status: 400 });
  const optionCount = (q.options as string[]).length;
  if (selectedOption !== null && (!Number.isInteger(selectedOption) || (selectedOption as number) < 0 || (selectedOption as number) >= optionCount))
    return NextResponse.json({ error: "Invalid option" }, { status: 400 });

  await db.answer.upsert({
    where: { candidateId_questionId: { candidateId: c.id, questionId } },
    create: { candidateId: c.id, questionId, selectedOption: selectedOption as number | null },
    update: { selectedOption: selectedOption as number | null },
  });
  return NextResponse.json({ ok: true });
}

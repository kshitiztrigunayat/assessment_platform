import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { hrGuard } from "@/lib/auth";
import { validateQuestions, type QuestionInput } from "@/lib/validate";

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const denied = await hrGuard();
  if (denied) return denied;
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const errors = validateQuestions(body.questions, body.durationMinutes);
  if (errors.length) return NextResponse.json({ error: "Invalid question bank", errors }, { status: 400 });
  const questions = body.questions as QuestionInput[];

  const bank = await db.$transaction(async (tx) => {
    const role = await tx.role.findUnique({ where: { id } });
    if (!role) return null;
    const last = await tx.questionBank.aggregate({ where: { roleId: id }, _max: { version: true } });
    // Old versions stay in the database; invited candidates keep theirs.
    await tx.questionBank.updateMany({ where: { roleId: id }, data: { isActive: false } });
    return tx.questionBank.create({
      data: {
        roleId: id,
        version: (last._max.version ?? 0) + 1,
        durationMinutes: body.durationMinutes,
        isActive: true,
        questions: {
          create: questions.map((q, i) => ({
            order: i + 1, text: q.text.trim(), options: q.options.map((o) => o.trim()), correctOption: q.correctOption,
          })),
        },
      },
    });
  });
  if (!bank) return NextResponse.json({ error: "Role not found" }, { status: 404 });
  return NextResponse.json(bank, { status: 201 });
}

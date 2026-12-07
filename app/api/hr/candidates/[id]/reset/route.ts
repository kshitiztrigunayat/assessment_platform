import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hrGuard } from "@/lib/auth";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await hrGuard();
  if (denied) return denied;
  const { id } = await params;
  const c = await db.candidate.findUnique({ where: { id } });
  if (!c) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await db.$transaction([
    db.answer.deleteMany({ where: { candidateId: id } }),
    db.candidate.update({
      where: { id },
      data: { status: "INVITED", startedAt: null, submittedAt: null, autoSubmitted: false, score: null, maxScore: null, interruptions: [], failedChecks: 0, lockedUntil: null },
    }),
  ]);
  return NextResponse.json({ ok: true });
}

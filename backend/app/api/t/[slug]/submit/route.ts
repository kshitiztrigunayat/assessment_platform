import { NextResponse, type NextRequest } from "next/server";
import { candidateGuard, gradeAndSubmit } from "@/lib/exam";

export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = await candidateGuard(slug, 24 * 3600_000); // do not pre-empt: grade below with the client's flag
  if (g.error) return g.error;
  const body = await req.json().catch(() => ({}));
  // Already submitted (e.g. swept after a timeout)? Idempotent success, so the client can move on.
  if (g.candidate.status === "SUBMITTED") return NextResponse.json({ ok: true });
  if (g.candidate.status !== "IN_PROGRESS") return NextResponse.json({ error: "Exam not started" }, { status: 409 });
  await gradeAndSubmit(g.candidate.id, body.auto === true);
  return NextResponse.json({ ok: true });
}

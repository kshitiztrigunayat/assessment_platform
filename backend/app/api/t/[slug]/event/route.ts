import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { candidateGuard, type Interruption } from "@/lib/exam";

// Logs that the camera or screen share ended. Only the type and the server time are stored, never any media.
export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = await candidateGuard(slug);
  if (g.error) return g.error;
  const c = g.candidate;
  const body = await req.json().catch(() => ({}));
  if (body.type !== "camera" && body.type !== "screen") return NextResponse.json({ error: "Invalid type" }, { status: 400 });
  if (c.status !== "IN_PROGRESS") return NextResponse.json({ ok: true });
  const list = (Array.isArray(c.interruptions) ? c.interruptions : []) as Interruption[];
  if (list.length < 200) list.push({ type: body.type, at: new Date().toISOString() });
  await db.candidate.update({ where: { id: c.id }, data: { interruptions: list } });
  return NextResponse.json({ ok: true });
}

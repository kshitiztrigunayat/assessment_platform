import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hrGuard } from "@/lib/auth";
import { candidateReport } from "@/lib/data-direct";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await hrGuard();
  if (denied) return denied;
  const { id } = await params;
  const data = await candidateReport(id);
  return data ? NextResponse.json(data) : NextResponse.json({ error: "Not found" }, { status: 404 });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await hrGuard();
  if (denied) return denied;
  const { id } = await params;
  const c = await db.candidate.findUnique({ where: { id } });
  if (!c) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (c.status !== "INVITED" || c.startedAt)
    return NextResponse.json({ error: "Only candidates who have not started can be deleted. Use reset instead." }, { status: 409 });
  await db.candidate.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

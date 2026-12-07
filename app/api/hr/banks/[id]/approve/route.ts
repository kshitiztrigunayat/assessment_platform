import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hrGuard } from "@/lib/auth";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await hrGuard();
  if (denied) return denied;
  const { id } = await params;
  const bank = await db.questionBank.findUnique({ where: { id } });
  if (!bank) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!bank.isActive) return NextResponse.json({ error: "This version was replaced and cannot be approved." }, { status: 409 });
  if (bank.approvedAt) return NextResponse.json(bank);
  return NextResponse.json(await db.questionBank.update({ where: { id }, data: { approvedAt: new Date() } }));
}

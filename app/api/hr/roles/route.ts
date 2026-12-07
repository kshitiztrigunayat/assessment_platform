import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { hrGuard } from "@/lib/auth";

export async function GET() {
  const denied = await hrGuard();
  if (denied) return denied;
  return NextResponse.json(await db.role.findMany({ orderBy: { name: "asc" } }));
}

export async function POST(req: NextRequest) {
  const denied = await hrGuard();
  if (denied) return denied;
  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name.trim().replace(/\s+/g, " ") : "";
  if (!name || name.length > 100) return NextResponse.json({ error: "Enter a role name (up to 100 characters)." }, { status: 400 });
  const existing = await db.role.findFirst({ where: { name: { equals: name, mode: "insensitive" } } });
  if (existing) return NextResponse.json({ error: "That role already exists.", id: existing.id }, { status: 409 });
  return NextResponse.json(await db.role.create({ data: { name } }), { status: 201 });
}

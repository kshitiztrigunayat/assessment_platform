import { NextResponse } from "next/server";
import { hrGuard } from "@/lib/auth";
import { rolePage } from "@/lib/data-direct";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await hrGuard();
  if (denied) return denied;
  const { id } = await params;
  const data = await rolePage(id);
  return data ? NextResponse.json(data) : NextResponse.json({ error: "Not found" }, { status: 404 });
}

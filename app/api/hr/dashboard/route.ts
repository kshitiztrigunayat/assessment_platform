import { NextResponse } from "next/server";
import { hrGuard } from "@/lib/auth";
import { dashboard } from "@/lib/data-direct";

export const dynamic = "force-dynamic";

export async function GET() {
  const denied = await hrGuard();
  if (denied) return denied;
  return NextResponse.json(await dashboard());
}

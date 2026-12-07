import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { sweepExpired } from "@/lib/exam";

export const dynamic = "force-dynamic";

// Submits expired in-progress attempts (candidate closed the tab). Call every few minutes from a scheduler:
//   curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://<backend>/api/cron/sweep
export async function POST(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const got = req.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  const ok = !!secret && got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
  if (!ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  await sweepExpired();
  return NextResponse.json({ ok: true });
}

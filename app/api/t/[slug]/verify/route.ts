import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { loadCandidate } from "@/lib/exam";
import { CAND_MAX_AGE, candCookie, cookieSecure, signToken } from "@/lib/session";
import { normEmail, normName } from "@/lib/validate";

const MAX_FAILS = 5;
const LOCK_MS = 15 * 60_000;
const MISMATCH = "This link doesn't match your details. Please check with HR.";

export async function POST(req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const body = await req.json().catch(() => ({}));
  const name = typeof body.name === "string" ? body.name : "";
  const email = typeof body.email === "string" ? body.email : "";

  const c = await loadCandidate({ slug });
  if (!c) return NextResponse.json({ error: MISMATCH }, { status: 404 });
  if (c.status === "SUBMITTED") return NextResponse.json({ error: "submitted" }, { status: 409 });

  if (c.lockedUntil && c.lockedUntil > new Date()) {
    const mins = Math.ceil((c.lockedUntil.getTime() - Date.now()) / 60_000);
    return NextResponse.json({ error: `Too many failed attempts. This link is locked for ${mins} more minute(s).`, locked: true }, { status: 423 });
  }

  const ok = normEmail(email) === normEmail(c.email) && normName(name) === normName(c.name);
  if (!ok) {
    const fails = c.failedChecks + 1;
    const lock = fails >= MAX_FAILS;
    await db.candidate.update({
      where: { id: c.id },
      data: { failedChecks: lock ? 0 : fails, lockedUntil: lock ? new Date(Date.now() + LOCK_MS) : c.lockedUntil },
    });
    if (lock) return NextResponse.json({ error: "Too many failed attempts. This link is locked for 15 minutes.", locked: true }, { status: 423 });
    return NextResponse.json({ error: MISMATCH }, { status: 403 });
  }

  await db.candidate.update({ where: { id: c.id }, data: { failedChecks: 0, lockedUntil: null } });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(candCookie(slug), await signToken({ slug }, CAND_MAX_AGE), {
    httpOnly: true, sameSite: "lax", secure: cookieSecure(), path: "/", maxAge: CAND_MAX_AGE,
  });
  return res;
}

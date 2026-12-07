import { NextResponse, type NextRequest } from "next/server";
import { HR_COOKIE, HR_MAX_AGE, checkHrCredentials, cookieSecure, signToken } from "@/lib/session";
import { rateLimit } from "@/lib/ratelimit";

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
  if (!rateLimit(`login:${ip}`, 5, 60_000))
    return NextResponse.json({ error: "Too many attempts. Try again in a minute." }, { status: 429 });
  const body = await req.json().catch(() => ({}));
  const email = typeof body.email === "string" ? body.email : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!checkHrCredentials(email, password)) return NextResponse.json({ error: "Wrong email or password." }, { status: 401 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(HR_COOKIE, await signToken({ role: "hr", email: email.trim().toLowerCase() }, HR_MAX_AGE), {
    httpOnly: true, sameSite: "lax", secure: cookieSecure(), path: "/", maxAge: HR_MAX_AGE,
  });
  return res;
}

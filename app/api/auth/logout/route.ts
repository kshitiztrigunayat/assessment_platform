import { NextResponse } from "next/server";
import { HR_COOKIE } from "@/lib/session";

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(HR_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 });
  return res;
}

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { HR_COOKIE, readToken } from "./session";

export async function hrSession() {
  const jar = await cookies();
  const p = await readToken(jar.get(HR_COOKIE)?.value);
  return p?.role === "hr" ? p : null;
}

/** For route handlers: returns a 401 response when not logged in, else null. */
export async function hrGuard() {
  if (await hrSession()) return null;
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

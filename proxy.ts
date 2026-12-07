import { NextResponse, type NextRequest } from "next/server";
import { HR_COOKIE, readToken } from "@/lib/session";

// Optimistic gate only. Every /api/hr route handler re-checks the session itself.
export async function proxy(req: NextRequest) {
  const session = await readToken(req.cookies.get(HR_COOKIE)?.value);
  if (session?.role === "hr") return NextResponse.next();
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}

export const config = { matcher: ["/api/hr/:path*"] };

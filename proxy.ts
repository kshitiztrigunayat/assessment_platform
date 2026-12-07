import { NextResponse, type NextRequest } from "next/server";
import { HR_COOKIE, readToken } from "@/lib/session";

// Optimistic gate only. Every page and route handler under /hr and /api/hr re-checks the session itself.
export async function proxy(req: NextRequest) {
  const session = await readToken(req.cookies.get(HR_COOKIE)?.value);
  if (session?.role === "hr") return NextResponse.next();
  if (req.nextUrl.pathname.startsWith("/api/")) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.redirect(new URL("/login", req.url));
}

export const config = { matcher: ["/hr/:path*", "/api/hr/:path*"] };

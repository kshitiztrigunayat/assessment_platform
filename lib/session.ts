import { SignJWT, jwtVerify } from "jose";
import { createHash, timingSafeEqual } from "node:crypto";

export const HR_COOKIE = "hr_session";
export const HR_MAX_AGE = 8 * 60 * 60; // 8 hours
export const CAND_MAX_AGE = 12 * 60 * 60;
export const candCookie = (slug: string) => `cand_${slug}`;

function key() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set to 32+ characters");
  return new TextEncoder().encode(s);
}

export const cookieSecure = () => (process.env.APP_BASE_URL ?? "").startsWith("https");

export async function signToken(payload: Record<string, string>, maxAgeSec: number) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${maxAgeSec}s`)
    .sign(key());
}

export async function readToken(token: string | undefined) {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    return payload as Record<string, string>;
  } catch {
    return null;
  }
}

function safeEqual(a: string, b: string) {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

/** HR_EMAIL may be a comma-separated list. HR_PASSWORD is either one shared password or a list paired by index. */
export function checkHrCredentials(email: string, password: string) {
  const emails = (process.env.HR_EMAIL ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const passwords = (process.env.HR_PASSWORD ?? "").split(",").map((s) => s.trim());
  if (!emails.length || !passwords.length || !passwords[0]) return false;
  let ok = false; // no early exit: compare against every entry
  emails.forEach((e, i) => {
    const pw = passwords.length === 1 ? passwords[0] : passwords[i] ?? "";
    const a = safeEqual(e, email.trim().toLowerCase());
    const b = safeEqual(pw, password);
    if (a && b && pw) ok = true;
  });
  return ok;
}

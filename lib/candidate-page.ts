import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCandidateState } from "./data";

export type Verified = { name: string; roleName: string; minutes: number; questionCount: number; status: "INVITED" | "IN_PROGRESS" | "SUBMITTED" };
import { candCookie, readToken } from "./session";

/** For candidate pages after verification: requires the cookie for this slug; sends everyone else back to /t/<slug>. */
export async function requireVerified(slug: string) {
  const tok = await readToken((await cookies()).get(candCookie(slug))?.value);
  if (!tok || tok.slug !== slug) redirect(`/t/${slug}`);
  const s = await getCandidateState(slug, true);
  if (!s.found || !("name" in s)) redirect(`/t/${slug}`);
  return s as unknown as Verified;
}

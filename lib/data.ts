// Data access for server-rendered pages.
//  - BACKEND_URL set (Netlify): fetch JSON from the Render backend, forwarding the visitor's cookies.
//  - BACKEND_URL unset (local dev, or the backend itself): read the database directly.
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import type { CandidateReportData, CandidateStateData, DashboardRow, RolePageData } from "./data-direct";

export const BACKEND_URL = (process.env.BACKEND_URL ?? "").replace(/\/$/, "");

async function remote<T>(path: string, loginPath: string): Promise<T | null> {
  const jar = await cookies();
  const res = await fetch(`${BACKEND_URL}${path}`, { headers: { cookie: jar.toString() }, cache: "no-store" });
  if (res.status === 401) redirect(loginPath);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Backend ${path} responded ${res.status}`);
  return res.json();
}

const direct = () => import("./data-direct");

export async function getDashboard(): Promise<DashboardRow[]> {
  return BACKEND_URL ? ((await remote<DashboardRow[]>("/api/hr/dashboard", "/login")) ?? []) : (await direct()).dashboard();
}
export async function getRolePage(id: string): Promise<RolePageData> {
  const d = BACKEND_URL ? await remote<RolePageData>(`/api/hr/roles/${id}`, "/login") : await (await direct()).rolePage(id);
  if (!d) notFound();
  return d;
}
export async function getCandidateReport(id: string): Promise<CandidateReportData> {
  const d = BACKEND_URL ? await remote<CandidateReportData>(`/api/hr/candidates/${id}`, "/login") : await (await direct()).candidateReport(id);
  if (!d) notFound();
  return d;
}
/** `verified` = the candidate cookie for this slug was already checked by the caller. */
export async function getCandidateState(slug: string, verified: boolean): Promise<CandidateStateData> {
  if (!BACKEND_URL) return (await direct()).candidateState(slug, verified);
  return (await remote<CandidateStateData>(`/api/t/${slug}/state`, `/t/${slug}`)) ?? { found: false };
}

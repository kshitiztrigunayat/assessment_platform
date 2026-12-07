import { Navigate } from "react-router-dom";
import type { ApiState } from "@/lib/useApi";

/** Returns an element to render instead of the page (loading / redirect / error), or null when data is ready. */
export function gate<T>(s: ApiState<T>, loginPath = "/login", notFound = "Not found."): React.ReactNode | null {
  if (s.status === 401) return <Navigate to={loginPath} replace />;
  if (s.status === 404) return <p className="py-10 text-center text-slate-600">{notFound}</p>;
  if (s.status === null) return <p className="py-10 text-center text-slate-500">Loading…</p>;
  if (!s.data) return <p className="py-10 text-center text-red-600">Could not load. Please refresh.</p>;
  return null;
}

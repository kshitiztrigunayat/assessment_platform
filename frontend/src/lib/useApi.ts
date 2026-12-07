import { useEffect, useState } from "react";
import { useRefreshVersion } from "./nav";

export type ApiState<T> = { data: T | null; status: number | null }; // status null = still loading the first time

/** GET a JSON endpoint; refetches when router.refresh() is called. Keeps the previous data while refetching. */
export function useApi<T>(url: string): ApiState<T> {
  const v = useRefreshVersion();
  const [state, setState] = useState<ApiState<T>>({ data: null, status: null });
  useEffect(() => {
    let live = true;
    setState((s) => (s.status === null ? s : { ...s }));
    fetch(url, { cache: "no-store" })
      .then(async (r) => ({ status: r.status, data: r.ok ? ((await r.json()) as T) : ((await r.json().catch(() => null)) as T | null) }))
      .then((s) => live && setState(s))
      .catch(() => live && setState({ data: null, status: 0 }));
    return () => { live = false; };
  }, [url, v]);
  return state;
}

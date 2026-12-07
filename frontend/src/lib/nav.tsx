// Tiny navigation layer so the components keep a Next-like API (Link, useRouter().push/replace/refresh).
import { useMemo, useSyncExternalStore, type AnchorHTMLAttributes } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";

export function Link({ href, ...rest }: { href: string } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href">) {
  return <RouterLink to={href} {...rest} />;
}

let version = 0;
const subs = new Set<() => void>();
export function refresh() {
  version++;
  subs.forEach((f) => f());
}
/** Changes whenever router.refresh() is called; data hooks refetch when it changes. */
export const useRefreshVersion = () =>
  useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, () => version);

export function useRouter() {
  const nav = useNavigate();
  return useMemo(() => ({
    push: (p: string) => nav(p),
    replace: (p: string) => nav(p, { replace: true }),
    refresh,
  }), [nav]);
}

const TZ = "Asia/Kolkata";

export function fmtIST(d: Date | string | null | undefined) {
  if (!d) return "—";
  return (
    new Intl.DateTimeFormat("en-IN", {
      timeZone: TZ,
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    }).format(new Date(d)) + " IST"
  );
}

export function fmtDuration(ms: number | null | undefined) {
  if (ms == null || ms < 0) return "—";
  const s = Math.round(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h ? `${h}h ${m}m ${sec}s` : `${m}m ${sec}s`;
}

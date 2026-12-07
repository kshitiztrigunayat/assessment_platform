import { useParams } from "react-router-dom";
import { Link } from "@/lib/nav";
import clsx from "clsx";
import { useApi } from "@/lib/useApi";
import type { CandidateReportData } from "@/lib/types";
import { gate } from "./Loading";
import { fmtDuration, fmtIST } from "@/lib/time";
import { markFor, fmtScore } from "@/lib/marking";
import { StatusBadge, optionLetter } from "@/components/ui";

export default function CandidateReport() {
  const { id } = useParams();
  const s = useApi<CandidateReportData>(`/api/hr/candidates/${id}`); // the backend submits first if their time ran out
  const g = gate(s, "/login", "Candidate not found.");
  if (g) return g;
  const c = s.data!;
  const questions = c.questions;
  const submitted = c.status === "SUBMITTED";
  const taken = c.startedAt && c.submittedAt ? new Date(c.submittedAt).getTime() - new Date(c.startedAt).getTime() : null;
  const pct = c.score != null && c.maxScore ? Math.round((c.score / c.maxScore) * 1000) / 10 : null;
  const interruptions = c.interruptions;
  const camera = interruptions.filter((i) => i.type === "camera");
  const screen = interruptions.filter((i) => i.type === "screen");

  const stats: [string, React.ReactNode][] = [
    ["Role", `${c.roleName} (bank v${c.bankVersion})`],
    ["Status", <StatusBadge key="s" status={c.status} />],
    ["Score", c.score != null ? `${fmtScore(c.score)} / ${c.maxScore}` : "—"],
    ["Percentage", pct != null ? `${pct}%` : "—"],
    ["Time taken", fmtDuration(taken)],
    ["Started", fmtIST(c.startedAt)],
    ["Submitted", fmtIST(c.submittedAt)],
    ["Submitted by", submitted ? (c.autoSubmitted ? "Auto-submitted at time-out" : "Candidate") : "—"],
  ];

  return (
    <>
      <div>
        <Link href={`/hr/roles/${c.roleId}`} className="text-sm text-slate-500 hover:underline">← {c.roleName}</Link>
        <h1 className="text-2xl font-semibold">{c.name}</h1>
        <p className="text-slate-500">{c.email}</p>
      </div>

      <div className="card grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(([k, v]) => (
          <div key={k}><p className="text-xs uppercase tracking-wide text-slate-500">{k}</p><p className="font-medium">{v}</p></div>
        ))}
      </div>

      <div className="card">
        <h2 className="mb-2 font-semibold">Camera &amp; screen share</h2>
        {interruptions.length === 0 ? (
          <p className="text-sm text-slate-600">No interruptions recorded.</p>
        ) : (
          <div className="space-y-2 text-sm">
            <p>Camera closed {camera.length} time(s) · Screen share closed {screen.length} time(s)</p>
            <ul className="list-disc pl-5 text-slate-600">
              {interruptions.map((i, n) => <li key={n}>{i.type === "camera" ? "Camera" : "Screen share"} closed at {fmtIST(i.at)}</li>)}
            </ul>
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h2 className="text-lg font-semibold">Answers</h2>
        {questions.map((q) => {
          const opts = q.options;
          const sel = q.selected;
          const result = sel == null ? "unanswered" : sel === q.correctOption ? "correct" : "wrong";
          const earned = markFor(sel, q.correctOption);
          return (
            <div key={q.id} className="card space-y-2">
              <div className="flex items-start justify-between gap-3">
                <p className="font-medium">{q.order}. {q.text}</p>
                <span className={clsx("badge shrink-0", result === "correct" ? "bg-green-100 text-green-800" : result === "wrong" ? "bg-red-100 text-red-800" : "bg-slate-100 text-slate-700")}>
                  {result} · {earned > 0 ? "+" : ""}{fmtScore(earned)}
                </span>
              </div>
              <ul className="grid gap-1.5 sm:grid-cols-2">
                {opts.map((o, i) => (
                  <li key={i} className={clsx("break-words rounded-md border px-2.5 py-1.5 text-sm",
                    i === q.correctOption ? "border-green-300 bg-green-50" : i === sel ? "border-red-300 bg-red-50" : "border-slate-200")}>
                    <span className="mr-1.5 font-semibold">{optionLetter(i)}.</span>{o}
                    {i === sel && <span className="ml-2 text-xs font-medium text-slate-600">(candidate&apos;s answer)</span>}
                    {i === q.correctOption && <span className="ml-2 text-xs font-medium text-green-700">(correct)</span>}
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </>
  );
}

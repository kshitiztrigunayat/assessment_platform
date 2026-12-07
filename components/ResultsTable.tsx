"use client";
import { useState } from "react";
import Link from "next/link";
import { downloadXlsx } from "@/lib/excel";
import { fmtDuration, fmtIST } from "@/lib/time";
import { fmtScore } from "@/lib/marking";
import { StatusBadge } from "./ui";

type Row = { id: string; name: string; email: string; status: string; score: number | null; maxScore: number | null; bankVersion: number; startedAt: string | null; submittedAt: string | null };

const pct = (r: Row) => (r.score != null && r.maxScore ? Math.round((r.score / r.maxScore) * 1000) / 10 : null);
const taken = (r: Row) => (r.startedAt && r.submittedAt ? new Date(r.submittedAt).getTime() - new Date(r.startedAt).getTime() : null);

export default function ResultsTable({ roleName, rows }: { roleName: string; rows: Row[] }) {
  const [dir, setDir] = useState<"desc" | "asc" | null>(null);
  const sorted = dir
    ? [...rows].sort((a, b) => ((a.score ?? -1) - (b.score ?? -1)) * (dir === "asc" ? 1 : -1))
    : rows;

  function exportXlsx() {
    downloadXlsx(`${roleName} - results.xlsx`, ["Name", "Email", "Status", "Score", "Out of", "Percentage", "Time taken", "Submitted at (IST)"],
      sorted.map((r) => [r.name, r.email, r.status, r.score ?? "", r.maxScore ?? "", pct(r) ?? "", fmtDuration(taken(r)), r.submittedAt ? fmtIST(r.submittedAt) : ""]));
  }

  return (
    <section className="card space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Results</h2>
        <button className="btn btn-sm" disabled={!rows.length} onClick={exportXlsx}>Export results</button>
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full">
          <thead>
            <tr>
              {["Name", "Email", "Status"].map((h) => <th key={h} className="th">{h}</th>)}
              <th className="th cursor-pointer select-none" onClick={() => setDir(dir === "desc" ? "asc" : "desc")}>Score {dir === "desc" ? "↓" : dir === "asc" ? "↑" : "↕"}</th>
              {["Percentage", "Time taken", "Submitted at"].map((h) => <th key={h} className="th">{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {sorted.map((r) => (
              <tr key={r.id}>
                <td className="td"><Link className="font-medium text-indigo-700 hover:underline" href={`/hr/candidates/${r.id}`}>{r.name}</Link></td>
                <td className="td">{r.email}</td>
                <td className="td"><StatusBadge status={r.status} /></td>
                <td className="td">{r.score != null ? `${fmtScore(r.score)} / ${r.maxScore}` : "—"}</td>
                <td className="td">{pct(r) != null ? `${pct(r)}%` : "—"}</td>
                <td className="td">{fmtDuration(taken(r))}</td>
                <td className="td whitespace-nowrap">{r.submittedAt ? fmtIST(r.submittedAt) : "—"}</td>
              </tr>
            ))}
            {!rows.length && <tr><td className="td text-slate-500" colSpan={7}>No candidates yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
}

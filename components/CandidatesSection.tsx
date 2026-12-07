"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { readSheet, downloadXlsx } from "@/lib/excel";
import { parseCandidateRows, normEmail, type CandidateInput, type RowError } from "@/lib/validate";
import { api } from "@/lib/api";
import { ErrorList, StatusBadge } from "./ui";

type Cand = { id: string; name: string; email: string; status: string; link: string; bankVersion: number };

export default function CandidatesSection({ roleName, bankId, candidates }: { roleName: string; bankId: string | null; candidates: Cand[] }) {
  const router = useRouter();
  const [valid, setValid] = useState<CandidateInput[]>([]);
  const [errors, setErrors] = useState<RowError[]>([]);
  const [serverErrors, setServerErrors] = useState<RowError[]>([]);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("");
  const [fileKey, setFileKey] = useState(0);

  async function onFile(f: File | undefined) {
    setServerErrors([]);
    if (!f) return;
    try {
      const existing = new Set(candidates.map((c) => normEmail(c.email)));
      const r = parseCandidateRows(await readSheet(f), existing);
      setValid(r.errors.length ? [] : r.candidates); // nothing is saved until every row is fixed
      setErrors(r.errors);
    } catch {
      setValid([]);
      setErrors([{ row: 0, message: "Could not read this file. Upload an .xlsx file." }]);
    }
  }

  async function generate() {
    if (!bankId) return;
    setBusy(true);
    const { ok, data } = await api("POST", `/api/hr/banks/${bankId}/candidates`, { candidates: valid });
    setBusy(false);
    if (!ok) return setServerErrors((data.errors ?? [data.error ?? "Failed"]).map((message) => ({ message })));
    setValid([]); setErrors([]); setFileKey((k) => k + 1);
    router.refresh();
  }

  async function act(method: "POST" | "DELETE", c: Cand) {
    const msg = method === "DELETE" ? `Delete ${c.name}? Their link will stop working.` : `Reset ${c.name}'s attempt? Answers are cleared and the link becomes usable again.`;
    if (!confirm(msg)) return;
    const { ok, data } = await api(method, method === "DELETE" ? `/api/hr/candidates/${c.id}` : `/api/hr/candidates/${c.id}/reset`);
    if (!ok) alert(data.error ?? "Failed");
    router.refresh();
  }

  async function copy(link: string) {
    await navigator.clipboard.writeText(link);
    setCopied(link);
    setTimeout(() => setCopied(""), 1500);
  }

  return (
    <section className="card space-y-4">
      <h2 className="text-lg font-semibold">Candidates &amp; exam links</h2>

      {bankId ? (
        <div className="space-y-3 rounded-lg bg-slate-50 p-3">
          <div className="flex items-end justify-between gap-3">
            <div className="flex-1">
              <label className="label">Upload candidate Excel (Name, Email)</label>
              <input key={fileKey} className="input bg-white" type="file" accept=".xlsx,.xls,.csv" onChange={(e) => onFile(e.target.files?.[0])} />
            </div>
            <a className="btn btn-sm" href="/templates/candidate-template.xlsx" download>Download template</a>
          </div>
          <ErrorList errors={errors} />
          <ErrorList errors={serverErrors} />
          {valid.length > 0 && (
            <>
              <div className="max-h-56 overflow-auto rounded-lg border border-slate-200 bg-white">
                <table className="w-full"><thead><tr><th className="th">Name</th><th className="th">Email</th></tr></thead>
                  <tbody>{valid.map((c) => <tr key={c.email}><td className="td">{c.name}</td><td className="td">{c.email}</td></tr>)}</tbody>
                </table>
              </div>
              <button className="btn btn-primary" disabled={busy} onClick={generate}>{busy ? "Generating…" : `Generate ${valid.length} link${valid.length > 1 ? "s" : ""}`}</button>
            </>
          )}
        </div>
      ) : (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Approve the current question bank to add candidates.</p>
      )}

      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">{candidates.length} candidate{candidates.length === 1 ? "" : "s"}</p>
        <button className="btn btn-sm" disabled={!candidates.length}
          onClick={() => downloadXlsx(`${roleName} - exam links.xlsx`, ["Name", "Email", "Role", "Exam Link"], candidates.map((c) => [c.name, c.email, roleName, c.link]))}>
          Export links
        </button>
      </div>
      {candidates.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full">
            <thead><tr>{["Name", "Email", "Role", "Link", "Status", ""].map((h) => <th key={h} className="th">{h}</th>)}</tr></thead>
            <tbody>
              {candidates.map((c) => (
                <tr key={c.id}>
                  <td className="td">{c.name}</td>
                  <td className="td">{c.email}</td>
                  <td className="td">{roleName}</td>
                  <td className="td max-w-xs">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-mono text-xs text-slate-600" title={c.link}>{c.link}</span>
                      <button className="btn btn-sm shrink-0" onClick={() => copy(c.link)}>{copied === c.link ? "Copied" : "Copy"}</button>
                    </div>
                  </td>
                  <td className="td"><StatusBadge status={c.status} /></td>
                  <td className="td whitespace-nowrap text-right">
                    {c.status !== "INVITED" && <button className="btn btn-sm mr-1" onClick={() => act("POST", c)}>Reset</button>}
                    {c.status === "INVITED" && <button className="btn btn-sm btn-danger" onClick={() => act("DELETE", c)}>Delete</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { readSheet } from "@/lib/excel";
import { parseQuestionRows, type QuestionInput, type RowError } from "@/lib/validate";
import { api } from "@/lib/api";
import { ErrorList, optionLetter } from "./ui";
import { fmtIST } from "@/lib/time";

type Q = { order: number; text: string; options: string[]; correctOption: number };
type Bank = { id: string; version: number; durationMinutes: number; approvedAt: string | null; questions: Q[] };

export default function BankSection({ roleId, bank }: { roleId: string; bank: Bank | null }) {
  const [replacing, setReplacing] = useState(false);
  if (!bank || replacing) return <BankUploader roleId={roleId} isReplace={!!bank} onCancel={bank ? () => setReplacing(false) : undefined} onDone={() => setReplacing(false)} />;
  return <BankReview bank={bank} onReplace={() => setReplacing(true)} />;
}

function BankUploader({ roleId, isReplace, onCancel, onDone }: { roleId: string; isReplace: boolean; onCancel?: () => void; onDone: () => void }) {
  const router = useRouter();
  const [minutes, setMinutes] = useState("30");
  const [questions, setQuestions] = useState<QuestionInput[]>([]);
  const [errors, setErrors] = useState<RowError[]>([]);
  const [fileName, setFileName] = useState("");
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState<RowError[]>([]);

  async function onFile(f: File | undefined) {
    setServerError([]);
    if (!f) return;
    setFileName(f.name);
    try {
      const { questions, errors } = parseQuestionRows(await readSheet(f));
      setQuestions(errors.length ? [] : questions);
      setErrors(errors);
    } catch {
      setQuestions([]);
      setErrors([{ row: 0, message: "Could not read this file. Upload an .xlsx file." }]);
    }
  }

  const mins = Number(minutes);
  const minsOk = Number.isInteger(mins) && mins >= 1;

  async function save() {
    setBusy(true);
    const { ok, data } = await api("POST", `/api/hr/roles/${roleId}/bank`, { durationMinutes: mins, questions });
    setBusy(false);
    if (!ok) return setServerError((data.errors ?? [data.error ?? "Save failed"]).map((message) => ({ message })));
    onDone();
    router.refresh();
  }

  return (
    <section className="card space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-lg font-semibold">{isReplace ? "Replace question bank" : "Add question bank"}</h2>
          <p className="text-sm text-slate-500">
            {isReplace
              ? "This creates a new version that needs approval. Candidates already invited keep the version they were given."
              : "Upload the questions for this role's exam and set the total time."}
          </p>
        </div>
        <a className="btn btn-sm" href="/templates/question-bank-template.xlsx" download>Download template</a>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Question Excel (.xlsx)</label>
          <input className="input" type="file" accept=".xlsx,.xls,.csv" onChange={(e) => onFile(e.target.files?.[0])} />
        </div>
        <div>
          <label className="label">Total exam time (minutes)</label>
          <input className="input" type="number" min={1} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
        </div>
      </div>
      <ErrorList errors={errors} />
      <ErrorList errors={serverError} />
      {questions.length > 0 && (
        <p className="text-sm text-green-700">
          {fileName}: {questions.length} questions ready (+1 correct, −0.25 wrong, 0 unattempted). You can review them after saving.
        </p>
      )}
      <div className="flex gap-2">
        <button className="btn btn-primary" disabled={busy || !questions.length || !minsOk} onClick={save}>{busy ? "Saving…" : "Save question bank"}</button>
        {onCancel && <button className="btn" onClick={onCancel}>Cancel</button>}
      </div>
    </section>
  );
}

function BankReview({ bank, onReplace }: { bank: Bank; onReplace: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const questions = bank.questions;

  async function approve() {
    setBusy(true);
    const { ok, data } = await api("POST", `/api/hr/banks/${bank.id}/approve`);
    setBusy(false);
    if (!ok) return setError(data.error ?? "Could not approve");
    router.refresh();
  }

  return (
    <section className="card space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Question bank <span className="text-slate-400">v{bank.version}</span></h2>
          <p className="text-sm text-slate-600">
            {questions.length} questions · max score {questions.length} · {bank.durationMinutes} minutes ·{" "}
            {bank.approvedAt ? <span className="font-medium text-green-700">Approved {fmtIST(bank.approvedAt)}</span> : <span className="font-medium text-amber-700">Awaiting approval</span>}
          </p>
        </div>
        <div className="flex gap-2">
          {!bank.approvedAt && <button className="btn btn-primary" disabled={busy} onClick={approve}>Approve question bank</button>}
          <button className="btn" onClick={onReplace}>Replace question bank</button>
        </div>
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!bank.approvedAt && <p className="text-sm text-amber-700">Review every question below, then approve. Candidates can only be added to an approved bank.</p>}
      <ol className="space-y-3">
        {questions.map((q) => (
          <li key={q.order} className="rounded-lg border border-slate-200 p-3">
            <div className="flex justify-between gap-3">
              <p className="font-medium">{q.order}. {q.text}</p>
            </div>
            <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {q.options.map((o, i) => (
                <li key={i} className={clsx("break-words rounded-md border px-2.5 py-1.5 text-sm", i === q.correctOption ? "border-green-300 bg-green-50 font-medium text-green-900" : "border-slate-200")}>
                  <span className="mr-1.5 font-semibold">{optionLetter(i)}.</span>{o}{i === q.correctOption && " ✓"}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}

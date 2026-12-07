import { Navigate, useParams } from "react-router-dom";
import CandidateShell from "@/components/CandidateShell";
import VerifyForm from "@/components/VerifyForm";
import ExamClient from "@/components/ExamClient";
import { Link } from "@/lib/nav";
import { useApi } from "@/lib/useApi";
import type { CandidateState } from "@/lib/types";

type Full = Extract<CandidateState, { name: string }>;
const isFull = (c: CandidateState | null): c is Full => !!c && c.found && "name" in c;

const Msg = ({ children }: { children: React.ReactNode }) => (
  <CandidateShell><div className="card text-center"><p className="text-lg font-medium">{children}</p></div></CandidateShell>
);

export function Verify() {
  const { slug = "" } = useParams();
  const s = useApi<CandidateState>(`/api/t/${slug}/state`);
  if (s.status === null) return <CandidateShell><p className="text-center text-slate-500">Loading…</p></CandidateShell>;
  const c = s.data;
  if (s.status === 404 || !c || !c.found) return <Msg>This link doesn&apos;t match your details. Please check with HR.</Msg>;
  if (c.status === "SUBMITTED") return <Msg>You have already submitted this exam.</Msg>;
  return <CandidateShell><VerifyForm slug={slug} /></CandidateShell>;
}

/** Candidate pages after verification: anyone without the verified cookie goes back to /t/<slug>. */
function useVerified(slug: string) {
  const s = useApi<CandidateState>(`/api/t/${slug}/state`);
  if (s.status === null) return { loading: true as const };
  if (!isFull(s.data)) return { redirect: `/t/${slug}` };
  return { c: s.data };
}

export function Instructions() {
  const { slug = "" } = useParams();
  const v = useVerified(slug);
  if ("loading" in v) return <CandidateShell><p className="text-center text-slate-500">Loading…</p></CandidateShell>;
  if ("redirect" in v) return <Navigate to={v.redirect!} replace />;
  const c = v.c!;
  if (c.status === "SUBMITTED") return <Navigate to={`/t/${slug}`} replace />;
  const count = c.questionCount;
  const rows: [string, string][] = [
    ["Role", c.roleName],
    ["Questions", String(count)],
    ["Maximum score", String(count)],
    ["Time limit", `${c.minutes} minutes`],
  ];
  return (
    <CandidateShell>
      <div className="card space-y-5">
        <h1 className="text-xl font-semibold">Hello, {c.name}</h1>
        <dl className="grid grid-cols-2 gap-3">
          {rows.map(([k, val]) => (<div key={k} className="rounded-lg bg-slate-50 p-3"><dt className="text-xs uppercase text-slate-500">{k}</dt><dd className="font-medium">{val}</dd></div>))}
        </dl>
        <div>
          <h2 className="mb-1 font-semibold">Rules</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
            <li><strong>Marking:</strong> <strong>+1</strong> for each correct answer, <strong>−0.25</strong> for each wrong answer, and <strong>0</strong> for a question you do not attempt. Every question carries the same marks.</li>
            <li>You have <strong>one attempt</strong>. Once submitted, it cannot be reopened.</li>
            <li>The timer starts when the exam begins and <strong>keeps running</strong> even if you refresh, leave or close the page.</li>
            <li>The exam is <strong>submitted automatically</strong> when the time reaches zero.</li>
            <li>Your answers are saved as you pick them. You can move between questions and change answers before submitting.</li>
            <li>You must allow <strong>camera</strong> and <strong>screen sharing</strong> and keep them on throughout. Nothing is recorded or stored; we only check that they stay on. If either is switched off, the exam is blocked until you turn it back on, and the time keeps running.</li>
          </ul>
        </div>
        <Link href={`/t/${slug}/exam`} className="btn btn-primary w-full">{c.status === "IN_PROGRESS" ? "Resume exam" : "Start now"}</Link>
      </div>
    </CandidateShell>
  );
}

export function Exam() {
  const { slug = "" } = useParams();
  const v = useVerified(slug);
  if ("loading" in v) return <CandidateShell><p className="text-center text-slate-500">Loading…</p></CandidateShell>;
  if ("redirect" in v) return <Navigate to={v.redirect!} replace />;
  const c = v.c!;
  if (c.status === "SUBMITTED") return <Navigate to={`/t/${slug}`} replace />;
  return <ExamClient slug={slug} roleName={c.roleName} minutes={c.minutes} resuming={c.status === "IN_PROGRESS"} />;
}

export function Done() {
  const { slug = "" } = useParams();
  const v = useVerified(slug);
  if ("loading" in v) return <CandidateShell><p className="text-center text-slate-500">Loading…</p></CandidateShell>;
  if ("redirect" in v) return <Navigate to={v.redirect!} replace />;
  const c = v.c!;
  if (c.status !== "SUBMITTED") return <Navigate to={`/t/${slug}/instructions`} replace />;
  return (
    <CandidateShell>
      <div className="card space-y-2 text-center">
        <h1 className="text-xl font-semibold">Thank you, {c.name}!</h1>
        <p className="text-slate-600">Your exam has been submitted. HR will be in touch about the next steps. You can close this page.</p>
      </div>
    </CandidateShell>
  );
}

import { redirect } from "next/navigation";
import { requireVerified } from "@/lib/candidate-page";
import CandidateShell from "@/components/CandidateShell";
import Link from "next/link";

export const dynamic = "force-dynamic";

export default async function Instructions({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = await requireVerified(slug);
  if (c.status === "SUBMITTED") redirect(`/t/${slug}`);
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
          {rows.map(([k, v]) => (<div key={k} className="rounded-lg bg-slate-50 p-3"><dt className="text-xs uppercase text-slate-500">{k}</dt><dd className="font-medium">{v}</dd></div>))}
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

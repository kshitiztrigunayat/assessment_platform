import { redirect } from "next/navigation";
import { requireVerified } from "@/lib/candidate-page";
import CandidateShell from "@/components/CandidateShell";

export const dynamic = "force-dynamic";

export default async function Done({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = await requireVerified(slug);
  if (c.status !== "SUBMITTED") redirect(`/t/${slug}/instructions`);
  return (
    <CandidateShell>
      <div className="card space-y-2 text-center">
        <h1 className="text-xl font-semibold">Thank you, {c.name}!</h1>
        <p className="text-slate-600">Your exam has been submitted. HR will be in touch about the next steps. You can close this page.</p>
      </div>
    </CandidateShell>
  );
}

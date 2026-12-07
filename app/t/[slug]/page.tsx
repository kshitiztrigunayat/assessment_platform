import { getCandidateState } from "@/lib/data";
import CandidateShell from "@/components/CandidateShell";
import VerifyForm from "@/components/VerifyForm";

export const dynamic = "force-dynamic";

export default async function VerifyPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = await getCandidateState(slug, false);
  return (
    <CandidateShell>
      {c.found && c.status === "SUBMITTED" ? (
        <div className="card text-center"><p className="text-lg font-medium">You have already submitted this exam.</p></div>
      ) : !c.found ? (
        <div className="card text-center"><p className="text-lg font-medium">This link doesn&apos;t match your details. Please check with HR.</p></div>
      ) : (
        <VerifyForm slug={slug} />
      )}
    </CandidateShell>
  );
}

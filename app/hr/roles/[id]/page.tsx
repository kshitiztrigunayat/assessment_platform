import Link from "next/link";
import { getRolePage } from "@/lib/data";
import BankSection from "@/components/BankSection";
import CandidatesSection from "@/components/CandidatesSection";
import ResultsTable from "@/components/ResultsTable";

export const dynamic = "force-dynamic";

export default async function RolePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { role, bank, approvedBankId, candidates } = await getRolePage(id);
  return (
    <>
      <div>
        <Link href="/hr" className="text-sm text-slate-500 hover:underline">← All roles</Link>
        <h1 className="text-2xl font-semibold">{role.name}</h1>
      </div>
      <BankSection roleId={role.id} bank={bank} />
      <CandidatesSection roleName={role.name} bankId={approvedBankId} candidates={candidates} />
      <ResultsTable roleName={role.name} rows={candidates} />
    </>
  );
}

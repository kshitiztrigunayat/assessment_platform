import { useParams } from "react-router-dom";
import { Link } from "@/lib/nav";
import BankSection from "@/components/BankSection";
import CandidatesSection from "@/components/CandidatesSection";
import ResultsTable from "@/components/ResultsTable";
import { useApi } from "@/lib/useApi";
import type { RolePageData } from "@/lib/types";
import { gate } from "./Loading";

export default function RolePage() {
  const { id } = useParams();
  const s = useApi<RolePageData>(`/api/hr/roles/${id}`);
  const g = gate(s, "/login", "Role not found.");
  if (g) return g;
  const { role, bank, approvedBankId, candidates } = s.data!;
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

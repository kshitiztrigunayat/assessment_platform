import { Link } from "@/lib/nav";
import RolePicker from "@/components/RolePicker";
import { useApi } from "@/lib/useApi";
import type { DashboardRow } from "@/lib/types";
import { gate } from "./Loading";

export default function Dashboard() {
  const s = useApi<DashboardRow[]>("/api/hr/dashboard");
  const g = gate(s);
  if (g) return g;
  const rows = s.data!;
  return (
    <>
      <div className="card">
        <h1 className="mb-3 text-lg font-semibold">Set up an exam</h1>
        <RolePicker roles={rows.map((r) => ({ id: r.id, name: r.name }))} />
      </div>
      <div className="card overflow-x-auto p-0">
        <table className="w-full">
          <thead>
            <tr>{["Role", "Question bank", "Invited", "In progress", "Submitted"].map((h) => <th key={h} className="th">{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="td"><Link className="font-medium text-indigo-700 hover:underline" href={`/hr/roles/${r.id}`}>{r.name}</Link></td>
                <td className="td text-slate-600">{r.bank}</td>
                <td className="td">{r.invited}</td>
                <td className="td">{r.inProgress}</td>
                <td className="td">{r.submitted}</td>
              </tr>
            ))}
            {!rows.length && <tr><td className="td text-slate-500" colSpan={5}>No roles yet. Add one above.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

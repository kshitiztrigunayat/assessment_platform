"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

const NEW = "__new__";

export default function RolePicker({ roles }: { roles: { id: string; name: string }[] }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function go() {
    setError("");
    if (value !== NEW) return router.push(`/hr/roles/${value}`);
    setBusy(true);
    const res = await fetch("/api/hr/roles", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
    const data = await res.json().catch(() => ({}));
    if (res.ok || data.id) return router.push(`/hr/roles/${data.id}`);
    setError(data.error ?? "Could not create role");
    setBusy(false);
  }

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="w-64">
        <label className="label" htmlFor="role">Role</label>
        <select id="role" className="input" value={value} onChange={(e) => setValue(e.target.value)}>
          <option value="" disabled>Select a role…</option>
          {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          <option value={NEW}>＋ Add new role</option>
        </select>
      </div>
      {value === NEW && (
        <div className="w-64">
          <label className="label" htmlFor="newrole">New role name</label>
          <input id="newrole" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. 3D Artist" />
        </div>
      )}
      <button className="btn btn-primary" disabled={busy || !value || (value === NEW && !name.trim())} onClick={go}>
        {value === NEW ? "Create role" : "Open"}
      </button>
      {error && <p className="w-full text-sm text-red-600">{error}</p>}
    </div>
  );
}

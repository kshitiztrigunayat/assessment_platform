"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function VerifyForm({ slug }: { slug: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [popup, setPopup] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch(`/api/t/${slug}/verify`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, email }) });
    if (res.ok) return router.replace(`/t/${slug}/instructions`);
    const data = await res.json().catch(() => ({}));
    if (data.error === "submitted") return router.refresh();
    setPopup(data.error ?? "Something went wrong. Please try again.");
    setBusy(false);
  }

  return (
    <>
      <form onSubmit={submit} className="card space-y-4">
        <div>
          <h1 className="text-xl font-semibold">Confirm your details</h1>
          <p className="text-sm text-slate-500">Enter your name and email exactly as HR has them.</p>
        </div>
        <div>
          <label className="label" htmlFor="name">Full name</label>
          <input id="name" className="input" required value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </div>
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        </div>
        <button className="btn btn-primary w-full" disabled={busy}>{busy ? "Checking…" : "Continue"}</button>
      </form>
      {popup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="alertdialog" aria-modal="true">
          <div className="card w-full max-w-sm space-y-4">
            <p className="font-medium">{popup}</p>
            <button className="btn btn-primary w-full" onClick={() => setPopup("")}>OK</button>
          </div>
        </div>
      )}
    </>
  );
}

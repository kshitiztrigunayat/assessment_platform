"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function HrNav() {
  const router = useRouter();
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/hr" className="font-semibold text-indigo-700">Ctruh Assessments · HR</Link>
        <button
          className="btn btn-sm"
          onClick={async () => {
            await fetch("/api/auth/logout", { method: "POST" });
            router.replace("/login");
          }}
        >
          Log out
        </button>
      </div>
    </header>
  );
}

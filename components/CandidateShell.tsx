export default function CandidateShell({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <>
      <header className="border-b border-slate-200 bg-white"><div className="mx-auto max-w-5xl px-4 py-3 font-semibold text-indigo-700">Ctruh Assessment</div></header>
      <main className={`mx-auto w-full flex-1 px-4 py-8 ${wide ? "max-w-6xl" : "max-w-xl"}`}>{children}</main>
    </>
  );
}

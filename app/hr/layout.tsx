import HrNav from "@/components/HrNav";
import { hrSession } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function HrLayout({ children }: { children: React.ReactNode }) {
  if (!(await hrSession())) redirect("/login"); // defence in depth; proxy.ts also gates /hr
  return (
    <>
      <HrNav />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6">{children}</main>
    </>
  );
}

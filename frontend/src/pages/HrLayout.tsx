import { Outlet } from "react-router-dom";
import HrNav from "@/components/HrNav";

// The API answers 401 for a missing/expired HR session; each page redirects to /login when it sees that.
export default function HrLayout() {
  return (
    <>
      <HrNav />
      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6">
        <Outlet />
      </main>
    </>
  );
}

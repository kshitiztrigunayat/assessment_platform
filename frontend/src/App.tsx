import { Navigate, Route, Routes } from "react-router-dom";
import Login from "./pages/Login";
import HrLayout from "./pages/HrLayout";
import Dashboard from "./pages/Dashboard";
import RolePage from "./pages/RolePage";
import CandidateReport from "./pages/CandidateReport";
import { Verify, Instructions, Exam, Done } from "./pages/Candidate";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/hr" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/hr" element={<HrLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="roles/:id" element={<RolePage />} />
        <Route path="candidates/:id" element={<CandidateReport />} />
      </Route>
      <Route path="/t/:slug" element={<Verify />} />
      <Route path="/t/:slug/instructions" element={<Instructions />} />
      <Route path="/t/:slug/exam" element={<Exam />} />
      <Route path="/t/:slug/done" element={<Done />} />
      <Route path="*" element={<p className="p-8 text-center text-slate-600">Page not found.</p>} />
    </Routes>
  );
}

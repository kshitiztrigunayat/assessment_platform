// JSON shapes returned by the backend API (mirrors backend lib/data-direct.ts).
export type DashboardRow = { id: string; name: string; bank: string; invited: number; inProgress: number; submitted: number };
export type Status = "INVITED" | "IN_PROGRESS" | "SUBMITTED";
export type RolePageData = {
  role: { id: string; name: string };
  bank: { id: string; version: number; durationMinutes: number; approvedAt: string | null; questions: { order: number; text: string; options: string[]; correctOption: number }[] } | null;
  approvedBankId: string | null;
  candidates: { id: string; name: string; email: string; status: Status; link: string; bankVersion: number; score: number | null; maxScore: number | null; startedAt: string | null; submittedAt: string | null }[];
};
export type CandidateReportData = {
  id: string; name: string; email: string; status: Status; roleId: string; roleName: string; bankVersion: number;
  score: number | null; maxScore: number | null; autoSubmitted: boolean; startedAt: string | null; submittedAt: string | null;
  interruptions: { type: "camera" | "screen"; at: string }[];
  questions: { id: string; order: number; text: string; options: string[]; correctOption: number; selected: number | null }[];
};
export type CandidateState =
  | { found: false }
  | { found: true; status: "OPEN" | "SUBMITTED" }
  | { found: true; status: Status; name: string; roleName: string; minutes: number; questionCount: number };

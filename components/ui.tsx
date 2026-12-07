import clsx from "clsx";

const STATUS: Record<string, string> = {
  INVITED: "bg-slate-100 text-slate-700",
  IN_PROGRESS: "bg-amber-100 text-amber-800",
  SUBMITTED: "bg-green-100 text-green-800",
};
const LABEL: Record<string, string> = { INVITED: "Invited", IN_PROGRESS: "In progress", SUBMITTED: "Submitted" };

export const StatusBadge = ({ status }: { status: string }) => (
  <span className={clsx("badge", STATUS[status])}>{LABEL[status] ?? status}</span>
);

export const ErrorList = ({ errors }: { errors: { row?: number; message: string }[] }) =>
  errors.length ? (
    <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
      <p className="mb-1 font-medium">Fix these before saving ({errors.length}):</p>
      <ul className="max-h-48 list-disc space-y-0.5 overflow-auto pl-5">
        {errors.map((e, i) => (
          <li key={i}>{e.row ? `Row ${e.row}: ` : ""}{e.message}</li>
        ))}
      </ul>
    </div>
  ) : null;

export const optionLetter = (i: number) => String.fromCharCode(65 + i);

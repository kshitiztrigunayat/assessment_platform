// Pure validation shared by the browser (Excel preview) and the server (never trust the browser).

export type QuestionInput = { text: string; options: string[]; correctOption: number };
export type CandidateInput = { name: string; email: string };
export type RowError = { row?: number; message: string };
export type SheetRow = { row: number; cells: Record<string, string> }; // row = Excel row number, keys = lowercase headers

export const LIMITS = { maxQuestions: 300, maxCandidates: 1000, text: 2000, option: 1000, maxMinutes: 600 };
const LETTERS = ["A", "B", "C", "D"];
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const normEmail = (s: string) => s.trim().toLowerCase();
export const normName = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/** Turn sheet rows into questions, with a row-numbered error for every bad row. */
export function parseQuestionRows(rows: SheetRow[]) {
  const questions: QuestionInput[] = [];
  const errors: RowError[] = [];
  for (const { row, cells } of rows) {
    const text = (cells["question"] ?? "").trim();
    const opts = LETTERS.map((l) => (cells[`option ${l.toLowerCase()}`] ?? "").trim());
    const answer = (cells["correct answer"] ?? "").trim().toUpperCase();
    const problems: string[] = [];

    if (!text) problems.push("Question is empty");
    if (!opts[0] || !opts[1]) problems.push("Options A and B are required");
    const filled = opts.filter(Boolean).length;
    const contiguous = opts.slice(0, filled).every(Boolean);
    if (!contiguous) problems.push("Options must be filled in order (no gaps, e.g. D without C)");
    const idx = LETTERS.indexOf(answer);
    if (!answer) problems.push("Correct Answer is empty");
    else if (idx < 0) problems.push(`Correct Answer "${answer}" must be A, B, C or D`);
    else if (!opts[idx]) problems.push(`Correct Answer ${answer} points to an empty option`);
    if (problems.length) errors.push({ row, message: problems.join("; ") });
    else questions.push({ text, options: opts.slice(0, filled), correctOption: idx });
  }
  if (!rows.length) errors.push({ row: 0, message: "No question rows found in the first sheet" });
  if (questions.length > LIMITS.maxQuestions) errors.push({ row: 0, message: `Too many questions (max ${LIMITS.maxQuestions})` });
  return { questions, errors };
}

/** Server-side check of the JSON the browser sends. Returns a list of error strings (empty = ok). */
export function validateQuestions(input: unknown, duration: unknown) {
  const errors: string[] = [];
  if (!Number.isInteger(duration) || (duration as number) < 1 || (duration as number) > LIMITS.maxMinutes)
    errors.push(`Duration must be a whole number of minutes between 1 and ${LIMITS.maxMinutes}`);
  if (!Array.isArray(input) || input.length === 0) return [...errors, "At least one question is required"];
  if (input.length > LIMITS.maxQuestions) return [...errors, `Too many questions (max ${LIMITS.maxQuestions})`];
  input.forEach((q, i) => {
    const n = i + 1;
    if (!q || typeof q !== "object") return errors.push(`Question ${n}: invalid`);
    const { text, options, correctOption } = q as Record<string, unknown>;
    if (typeof text !== "string" || !text.trim() || text.length > LIMITS.text) errors.push(`Question ${n}: text is missing or too long`);
    if (!Array.isArray(options) || options.length < 2 || options.length > 4) return errors.push(`Question ${n}: needs 2 to 4 options`);
    if (options.some((o) => typeof o !== "string" || !o.trim() || o.length > LIMITS.option)) errors.push(`Question ${n}: an option is empty or too long`);
    if (!Number.isInteger(correctOption) || (correctOption as number) < 0 || (correctOption as number) >= options.length)
      errors.push(`Question ${n}: correct answer does not point to an option`);
  });
  return errors;
}

/** Excel rows -> candidates, flagging missing/invalid/duplicate emails. `existing` = emails already in this role. */
export function parseCandidateRows(rows: SheetRow[], existing: Set<string>) {
  const candidates: CandidateInput[] = [];
  const errors: RowError[] = [];
  const seen = new Map<string, number>();
  for (const { row, cells } of rows) {
    const name = (cells["name"] ?? "").trim().replace(/\s+/g, " ");
    const email = (cells["email"] ?? "").trim();
    const problems: string[] = [];
    if (!name) problems.push("Name is empty");
    if (!email) problems.push("Email is missing");
    else if (!EMAIL_RE.test(email)) problems.push(`Invalid email "${email}"`);
    else {
      const e = normEmail(email);
      if (existing.has(e)) problems.push("Email already has an exam for this role");
      else if (seen.has(e)) problems.push(`Duplicate email (same as row ${seen.get(e)})`);
      else seen.set(e, row);
    }
    if (problems.length) errors.push({ row, message: problems.join("; ") });
    else candidates.push({ name, email });
  }
  if (!rows.length) errors.push({ row: 0, message: "No candidate rows found in the first sheet" });
  return { candidates, errors };
}

export function validateCandidates(input: unknown) {
  const errors: string[] = [];
  if (!Array.isArray(input) || input.length === 0) return ["At least one candidate is required"];
  if (input.length > LIMITS.maxCandidates) return [`Too many candidates (max ${LIMITS.maxCandidates})`];
  const seen = new Set<string>();
  input.forEach((c, i) => {
    const { name, email } = (c ?? {}) as Record<string, unknown>;
    if (typeof name !== "string" || !name.trim() || name.length > 200) errors.push(`Candidate ${i + 1}: invalid name`);
    else if (typeof email !== "string" || !EMAIL_RE.test(email.trim()) || email.length > 320) errors.push(`Candidate ${i + 1}: invalid email`);
    else {
      const e = normEmail(email);
      if (seen.has(e)) errors.push(`Candidate ${i + 1}: duplicate email ${email}`);
      seen.add(e);
    }
  });
  return errors;
}

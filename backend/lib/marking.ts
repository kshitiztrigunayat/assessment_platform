// Fixed marking scheme for every exam: no per-question marks.
export const CORRECT_MARK = 1;
export const WRONG_MARK = -0.25;
export const BLANK_MARK = 0;

export function markFor(selected: number | null | undefined, correct: number) {
  if (selected == null) return BLANK_MARK;
  return selected === correct ? CORRECT_MARK : WRONG_MARK;
}

/** Show 0.25 steps cleanly: 3, 2.75, -0.25 */
export const fmtScore = (n: number) => String(Math.round(n * 100) / 100);

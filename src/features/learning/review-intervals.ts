/** Days until the next review after 1, 2, 3… correct answers in a row. */
export const REVIEW_INTERVALS = [1, 3, 7, 14, 30, 60] as const;

/** The step after an answer, and the days until the word comes back. */
export function nextInterval(step: number, isCorrect: boolean) {
  if (!isCorrect) return { reviewStep: 0, days: 1 };
  const reviewStep = Math.min(step + 1, REVIEW_INTERVALS.length);
  return { reviewStep, days: REVIEW_INTERVALS[reviewStep - 1] };
}

import type { ReviewedWord } from './activity';

/** The steps of each kind of badge, the easiest first. */
export const badgeGoals = {
  /** Days in a row. */
  streak: [3, 7, 30, 100],
  /** Different words found at the first attempt in a review. */
  words: [10, 50, 200, 500],
  /** Answers in reviews. */
  answers: [50, 250, 1000, 5000],
} as const;

export type BadgeKind = keyof typeof badgeGoals;

export interface Badge {
  kind: BadgeKind;
  goal: number;
  /** How far the learner is, never more than the goal. */
  value: number;
  /** The day it was earned, as in `ReviewedWord`, or null. */
  earnedOn: number | null;
}

/**
 * Badges come from the review history alone, so nothing has to be stored and
 * nobody can give themselves one. `streakRecords` is from `summarizeActivity`,
 * `reviews` must be in the order they were answered.
 */
export function listBadges(reviews: ReviewedWord[], streakRecords: number[]): Badge[] {
  const found = new Set<number>();
  const wordDays: number[] = [];
  for (const { day, isCorrect, wordId } of reviews) {
    if (!isCorrect || found.has(wordId)) continue;
    found.add(wordId);
    wordDays.push(day);
  }
  /** For each kind, the day on which the count became 1, 2, 3... */
  const reached: Record<BadgeKind, number[]> = {
    streak: streakRecords,
    words: wordDays,
    answers: reviews.map(({ day }) => day),
  };
  return (Object.keys(badgeGoals) as BadgeKind[]).flatMap((kind) =>
    badgeGoals[kind].map((goal) => ({
      kind,
      goal,
      value: Math.min(goal, reached[kind].length),
      earnedOn: reached[kind][goal - 1] ?? null,
    })),
  );
}

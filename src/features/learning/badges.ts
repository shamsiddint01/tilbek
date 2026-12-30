import type { ReviewedWord } from './activity';

/** The steps of each kind of badge, the easiest first. */
export const badgeGoals = {
  /** Days in a row. */
  streak: [3, 7, 30, 100],
  /** Different words found at the first attempt in a review. */
  words: [10, 50, 200, 500],
  /** Answers in reviews. */
  answers: [50, 250, 1000, 5000],
  /** Finished rounds. */
  game: [5, 25, 100, 500],
  speaking: [1, 10, 50, 200],
  listening: [1, 10, 50, 200],
} as const;

export type BadgeKind = keyof typeof badgeGoals;

export const roundActivities = ['game', 'speaking', 'listening'] as const;
export type RoundActivity = (typeof roundActivities)[number];

export interface RoundDay {
  /** As in `ReviewedWord`. */
  day: number;
  activity: RoundActivity;
}

export interface Badge {
  kind: BadgeKind;
  goal: number;
  /** How far the learner is, never more than the goal. */
  value: number;
  /** The day it was earned, as in `ReviewedWord`, or null. */
  earnedOn: number | null;
}

/**
 * Badges come from the history of reviews and finished rounds, so a badge itself
 * is never stored. `streakRecords` is from `summarizeActivity`; `reviews` and
 * `rounds` must be in the order they happened.
 */
export function listBadges(
  reviews: ReviewedWord[],
  streakRecords: number[],
  rounds: RoundDay[],
): Badge[] {
  const found = new Set<number>();
  const wordDays: number[] = [];
  for (const { day, isCorrect, wordId } of reviews) {
    if (!isCorrect || found.has(wordId)) continue;
    found.add(wordId);
    wordDays.push(day);
  }
  const roundDays = (activity: RoundActivity) =>
    rounds.filter((round) => round.activity === activity).map(({ day }) => day);
  /** For each kind, the day on which the count became 1, 2, 3... */
  const reached: Record<BadgeKind, number[]> = {
    streak: streakRecords,
    words: wordDays,
    answers: reviews.map(({ day }) => day),
    game: roundDays('game'),
    speaking: roundDays('speaking'),
    listening: roundDays('listening'),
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

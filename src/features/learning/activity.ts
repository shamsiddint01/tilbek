import { nextInterval } from './review-intervals';

export interface ReviewedWord {
  /** Days since 1970-01-01 in the learner's time zone. */
  day: number;
  wordId: number;
  reviewStep: number;
  isCorrect: boolean;
}

/**
 * reviewed: at least one answer; free: no word was waiting, so the streak goes
 * on; missed: words were waiting; none: before the first review; open: today,
 * not reviewed yet.
 */
export type DayState = 'reviewed' | 'free' | 'missed' | 'none' | 'open';

export interface ActivityDay {
  day: number;
  reviews: number;
  correct: number;
  state: DayState;
}

/**
 * Every day from `from` to `today`, and the streaks over the whole history.
 * `reviews` must be in the order they were answered. `stopped` holds words that
 * no longer come back, because the learner removed them or marked them mastered.
 */
export function summarizeActivity(
  reviews: ReviewedWord[],
  stopped: ReadonlySet<number>,
  from: number,
  today: number,
) {
  const first = Math.min(from, reviews[0]?.day ?? today);
  const length = today - first + 1;
  const total = new Array<number>(length).fill(0);
  const correct = new Array<number>(length).fill(0);
  // How the number of waiting words changes from one day to the next.
  const change = new Array<number>(length + 1).fill(0);
  const wait = (review: ReviewedWord, until: number) => {
    const start =
      review.day + nextInterval(review.reviewStep, review.isCorrect).days;
    if (start >= until) return;
    change[start - first] += 1;
    change[until - first] -= 1;
  };

  const last = new Map<number, ReviewedWord>();
  for (const review of reviews) {
    total[review.day - first] += 1;
    if (review.isCorrect) correct[review.day - first] += 1;
    const previous = last.get(review.wordId);
    if (previous) wait(previous, review.day);
    last.set(review.wordId, review);
  }
  for (const [wordId, review] of last) {
    if (!stopped.has(wordId)) wait(review, today + 1);
  }

  const days: ActivityDay[] = [];
  let waiting = 0;
  let started = false;
  let streak = 0;
  let longest = 0;
  /** The day on which each longer streak was first reached; 1 day first. */
  const streakRecords: number[] = [];
  for (let index = 0; index < length; index += 1) {
    waiting += change[index];
    const day = first + index;
    let state: DayState;
    if (total[index] > 0) state = 'reviewed';
    else if (day === today) state = 'open';
    else if (!started) state = 'none';
    else state = waiting > 0 ? 'missed' : 'free';

    if (state === 'reviewed') {
      started = true;
      streak += 1;
      if (streak > longest) {
        longest = streak;
        streakRecords.push(day);
      }
    } else if (state === 'missed') {
      streak = 0;
    }
    if (day >= from) {
      days.push({ day, reviews: total[index], correct: correct[index], state });
    }
  }
  return { currentStreak: streak, longestStreak: longest, streakRecords, days };
}

/** The Monday four weeks before this week, so that the page shows five weeks. */
export function activityStart(today: number): number {
  // 1970-01-01 was a Thursday.
  return today - ((today + 3) % 7) - 28;
}

/** Such as "2026-12-25". */
export function isoDate(day: number): string {
  return new Date(day * 86_400_000).toISOString().slice(0, 10);
}

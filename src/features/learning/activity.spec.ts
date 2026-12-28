import { activityStart, summarizeActivity } from './activity';

const answer = (day: number, reviewStep = 0, isCorrect = true, wordId = 1) => ({
  day,
  wordId,
  reviewStep,
  isCorrect,
});
const run = (
  reviews: ReturnType<typeof answer>[],
  today: number,
  stopped: number[] = [],
) => summarizeActivity(reviews, new Set(stopped), 100, today);
const states = (result: ReturnType<typeof run>) =>
  result.days.map((item) => item.state);

describe('summarizeActivity', () => {
  it('keeps the streak on days when no word was waiting', () => {
    // Correct on day 100 (back on 101) and on day 101 (back on 104).
    const result = run([answer(100), answer(101, 1), answer(104, 2)], 104);
    expect(states(result)).toEqual([
      'reviewed',
      'reviewed',
      'free',
      'free',
      'reviewed',
    ]);
    expect(result.currentStreak).toBe(3);
  });

  it('ends the streak when a waiting word was not reviewed', () => {
    const result = run([answer(100), answer(103, 1)], 103);
    expect(states(result)).toEqual(['reviewed', 'missed', 'missed', 'reviewed']);
    expect(result.currentStreak).toBe(1);
    expect(result.longestStreak).toBe(1);
  });

  it('leaves today open until it is over', () => {
    const result = run([answer(100)], 101);
    expect(states(result)).toEqual(['reviewed', 'open']);
    expect(result.currentStreak).toBe(1);
  });

  it('does not wait for a word the learner removed', () => {
    expect(run([answer(100)], 103).currentStreak).toBe(0);
    expect(run([answer(100)], 103, [1]).currentStreak).toBe(1);
  });

  it('counts answers, and streaks from before the days shown', () => {
    const result = run(
      [answer(98), answer(99, 1, false), answer(100), answer(100, 0, false, 2)],
      100,
    );
    expect(result.currentStreak).toBe(3);
    expect(result.days).toEqual([
      { day: 100, reviews: 2, correct: 1, state: 'reviewed' },
    ]);
  });

  it('has nothing to show before the first review', () => {
    const result = run([], 102);
    expect(states(result)).toEqual(['none', 'none', 'open']);
    expect(result.longestStreak).toBe(0);
  });
});

describe('activityStart', () => {
  it('is a Monday, 28 to 34 days ago', () => {
    const dayOf = (date: string) => Date.parse(date) / 86_400_000;
    expect(activityStart(dayOf('2026-12-25'))).toBe(dayOf('2026-11-23'));
    expect(activityStart(dayOf('2026-12-21'))).toBe(dayOf('2026-11-23'));
    expect(activityStart(dayOf('2026-12-20'))).toBe(dayOf('2026-11-16'));
  });
});

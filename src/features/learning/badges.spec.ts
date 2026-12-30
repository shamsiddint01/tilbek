import { summarizeActivity } from './activity';
import { badgeGoals, listBadges } from './badges';

const answer = (day: number, wordId: number, isCorrect = true) => ({
  day,
  wordId,
  reviewStep: 0,
  isCorrect,
});
const badge = (list: ReturnType<typeof listBadges>, kind: string, goal: number) =>
  list.find((item) => item.kind === kind && item.goal === goal);

describe('listBadges', () => {
  it('lists every badge, none earned, before the first review', () => {
    const list = listBadges([], [], []);
    expect(list).toHaveLength(Object.values(badgeGoals).flat().length);
    expect(list.every(({ earnedOn, value }) => earnedOn === null && value === 0)).toBe(true);
  });

  it('counts a word once, and only when it was found', () => {
    const reviews = [
      ...Array.from({ length: 9 }, (_, index) => answer(100, index + 1)),
      answer(101, 1),
      answer(101, 10, false),
    ];
    expect(badge(listBadges(reviews, [], []), 'words', 10)).toMatchObject({ earnedOn: null, value: 9 });
    expect(badge(listBadges([...reviews, answer(102, 10)], [], []), 'words', 10)).toMatchObject({
      earnedOn: 102,
      value: 10,
    });
  });

  it('counts wrong answers as practice', () => {
    const reviews = Array.from({ length: 51 }, (_, index) => answer(100 + index, 1, false));
    expect(badge(listBadges(reviews, [], []), 'answers', 50)).toMatchObject({ earnedOn: 149, value: 50 });
  });

  it('keeps a streak badge after the streak ends', () => {
    const reviews = [100, 101, 102, 110].map((day) => answer(day, 1, false));
    const { currentStreak, streakRecords } = summarizeActivity(reviews, new Set(), 100, 110);
    expect(currentStreak).toBe(1);
    expect(streakRecords).toEqual([100, 101, 102]);
    expect(badge(listBadges(reviews, streakRecords, []), 'streak', 3)?.earnedOn).toBe(102);
    expect(badge(listBadges(reviews, streakRecords, []), 'streak', 7)).toMatchObject({
      earnedOn: null,
      value: 3,
    });
  });

  it('counts finished rounds of each activity on their own', () => {
    const rounds = [
      { day: 100, activity: 'speaking' as const },
      ...Array.from({ length: 5 }, (_, index) => ({ day: 101 + index, activity: 'game' as const })),
    ];
    const list = listBadges([], [], rounds);
    expect(badge(list, 'speaking', 1)?.earnedOn).toBe(100);
    expect(badge(list, 'game', 5)?.earnedOn).toBe(105);
    expect(badge(list, 'game', 25)).toMatchObject({ earnedOn: null, value: 5 });
    expect(badge(list, 'listening', 1)).toMatchObject({ earnedOn: null, value: 0 });
  });
});

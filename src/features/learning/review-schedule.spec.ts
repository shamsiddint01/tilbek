import { LearningStatus } from '../../core/database/enums';
import { nextReview } from './review-schedule';

describe('nextReview', () => {
  it('waits longer after every correct answer', () => {
    const days: number[] = [];
    let step = 0;
    for (let answer = 0; answer < 7; answer += 1) {
      const next = nextReview(step, true);
      days.push(next.days);
      step = next.reviewStep;
    }
    expect(days).toEqual([1, 3, 7, 14, 30, 60, 60]);
  });

  it('brings a wrong answer back tomorrow, from the start', () => {
    expect(nextReview(5, false)).toEqual({
      reviewStep: 0,
      days: 1,
      status: LearningStatus.learning,
    });
  });

  it('counts a word as learned after one right answer', () => {
    expect(nextReview(0, true).status).toBe(LearningStatus.mastered);
    expect(nextReview(4, true).status).toBe(LearningStatus.mastered);
  });
});

import { LearningStatus } from '../../core/database/enums';
import { nextInterval } from './review-intervals';

/** A word is learned when its translation is found at the first attempt. */
export function nextReview(step: number, isCorrect: boolean) {
  return {
    ...nextInterval(step, isCorrect),
    status: isCorrect ? LearningStatus.mastered : LearningStatus.learning,
  };
}

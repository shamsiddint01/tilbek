import { normalizeValue } from '../../../core/database/normalize-value';
import { reviewChoices } from '../../learning/review-choices';

export interface Question {
  wordId: number;
  word: string;
  choices: string[];
  /** Index in `choices`. */
  answer: number;
}

export interface QuizWord {
  id: number;
  value: string;
  /** The most common one first. */
  translations: string[];
}

/** Asks about the first words that have a translation; the others lend wrong answers. */
export function buildQuestions(words: QuizWord[], count: number): Question[] {
  const seen = new Set<string>();
  const known = words.filter(({ translations, value }) => {
    const key = normalizeValue(value);
    if (translations.length === 0 || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return known
    .map(({ id, translations, value }) => {
      const others = known.flatMap((word) => (word.id === id ? [] : [word.translations]));
      const choices = reviewChoices(translations, others);
      return { wordId: id, word: value, choices, answer: choices.indexOf(translations[0]) };
    })
    .filter(({ choices }) => choices.length === 4)
    .slice(0, count);
}

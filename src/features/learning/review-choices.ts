import { normalizeValue } from '../../core/database/normalize-value';

/** Whether the answer is one of the word's own translations. */
export function isTranslation(answer: string, translations: string[]): boolean {
  const value = normalizeValue(answer);
  return translations.some((item) => normalizeValue(item) === value);
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const other = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]];
  }
  return shuffled;
}

/**
 * The word's first translation among up to three wrong ones, in random order.
 * `others` holds the translations of other words, one list for each word.
 */
export function reviewChoices(
  translations: string[],
  others: string[][],
  random: () => number = Math.random,
): string[] {
  const answer = translations[0];
  if (answer === undefined) return [];
  const isVerb = (value: string) => normalizeValue(value).endsWith('moq');
  const seen = new Set([normalizeValue(answer)]);
  const wrong = shuffle(others, random).flatMap((words) => {
    // A word that shares a translation would be a second right answer.
    if (words.length === 0 || words.some((item) => isTranslation(item, translations))) return [];
    const key = normalizeValue(words[0]);
    if (seen.has(key)) return [];
    seen.add(key);
    return [words[0]];
  });
  // Wrong answers in the same form, so that a lone verb does not stand out.
  const alike = wrong.filter((value) => isVerb(value) === isVerb(answer));
  const rest = wrong.filter((value) => isVerb(value) !== isVerb(answer));
  return shuffle([answer, ...[...alike, ...rest].slice(0, 3)], random);
}

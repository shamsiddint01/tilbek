import { normalizeValue } from '../core/database/normalize-value';
import type { WordContent } from './word-content-data';

export type AppliedContent = Pick<
  WordContent,
  'word' | 'partOfSpeech' | 'translations' | 'definition' | 'example'
>;

/** What the database holds for one word now. */
export interface StoredWord {
  value: string;
  partOfSpeech: string;
  definition: string;
  translations: readonly string[];
  examples: readonly string[];
}

export interface WordPlan {
  value?: string;
  partOfSpeech?: string;
  definition?: string;
  translations?: readonly string[];
  /** `replaces` is the old example; without it the example is new. */
  example?: { value: string; replaces?: string };
  /** Parts a person has edited, which stay as they are. */
  kept: string[];
}

export function toAppliedContent(entry: WordContent): AppliedContent {
  const { word, partOfSpeech, translations, definition, example } = entry;
  return { word, partOfSpeech, translations, definition, example };
}

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value, index) => value === b[index]);

export function isSameContent(a: AppliedContent, b: AppliedContent): boolean {
  return (
    a.word === b.word &&
    a.partOfSpeech === b.partOfSpeech &&
    a.definition === b.definition &&
    a.example === b.example &&
    sameList(a.translations, b.translations)
  );
}

/**
 * Decides what to change on one word. Only text that came from the code is
 * replaced: the machine-made start (`machine`) or an earlier update (`previous`).
 */
export function planWord(
  entry: AppliedContent,
  stored: StoredWord,
  machine: { word: string; translation: string } | undefined,
  previous?: AppliedContent,
): WordPlan {
  const plan: WordPlan = { kept: [] };
  const original = machine && normalizeValue(machine.translation);

  if (stored.value !== entry.word) {
    if (stored.value === machine?.word || stored.value === previous?.word) {
      plan.value = entry.word;
    } else plan.kept.push('spelling');
  }

  if (stored.partOfSpeech !== entry.partOfSpeech) {
    if (
      stored.partOfSpeech === 'unknown' ||
      stored.partOfSpeech === previous?.partOfSpeech
    ) {
      plan.partOfSpeech = entry.partOfSpeech;
    } else plan.kept.push('part of speech');
  }

  if (!sameList(stored.translations, entry.translations)) {
    const isMachineMade =
      stored.translations.length === 1 &&
      normalizeValue(stored.translations[0]) === original;
    if (
      isMachineMade ||
      (previous && sameList(stored.translations, previous.translations))
    ) {
      plan.translations = entry.translations;
    } else plan.kept.push('translation');
  }

  const hadDefinition = stored.definition === entry.definition;
  if (!hadDefinition) {
    if (
      normalizeValue(stored.definition) === original ||
      stored.definition === previous?.definition
    ) {
      plan.definition = entry.definition;
    } else plan.kept.push('definition');
  }

  if (previous) {
    if (
      previous.example !== entry.example &&
      stored.examples.includes(previous.example)
    ) {
      plan.example = { value: entry.example, replaces: previous.example };
    }
  } else if (stored.examples.length === 0 && !hadDefinition) {
    // With the definition already in place, a person removed the example.
    plan.example = { value: entry.example };
  }

  return plan;
}

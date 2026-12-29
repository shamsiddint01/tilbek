import { additionalVocabulary } from './demo-vocabulary-data';
import { wordContent } from './word-content-data';

describe('wordContent', () => {
  const key = (level: string, word: string) => `${level}:${word.toLowerCase()}`;

  it('lists each word once, and new words with their pronunciation', () => {
    const known = new Set(
      additionalVocabulary.map((item) => key(item.level, item.word)),
    );
    const keys = wordContent.map((item) => key(item.level, item.word));
    expect(new Set(keys).size).toBe(keys.length);
    // A word that is new must bring its pronunciation.
    expect(
      wordContent
        .filter((item) => !known.has(key(item.level, item.word)))
        .filter((item) => !/^\/.+\/$/.test(item.pronunciation ?? ''))
        .map((item) => item.word),
    ).toEqual([]);
  });

  it('leaves no word with machine-made text', () => {
    const written = new Set(wordContent.map((item) => key(item.level, item.word)));
    expect(
      additionalVocabulary.filter((item) => !written.has(key(item.level, item.word))),
    ).toEqual([]);
  });

  it.each(wordContent.map((item) => [item.word, item] as const))(
    '%s is complete',
    (_word, item) => {
      expect(item.translations.length).toBeGreaterThan(0);
      expect(new Set(item.translations).size).toBe(item.translations.length);
      for (const value of item.translations) {
        // One translation per item, written with the Uzbek letters o‘ and g‘.
        expect(value).not.toMatch(/[,;']|[oOgG]’/);
      }
      expect(item.example).toMatch(/^["“A-Z].*[.?!]$/);
      expect(item.definition).not.toMatch(/^[A-Z]|\.$/);
    },
  );
});

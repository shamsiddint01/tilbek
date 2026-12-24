import { additionalVocabulary } from './demo-vocabulary-data';

describe('additionalVocabulary', () => {
  it('contains exactly 1,000 unique translated words split across CEFR levels', () => {
    const counts = additionalVocabulary.reduce<Record<string, number>>(
      (result, item) => {
        result[item.level] = (result[item.level] ?? 0) + 1;
        return result;
      },
      {},
    );

    expect(additionalVocabulary).toHaveLength(1000);
    expect(new Set(additionalVocabulary.map((item) => item.word.toLowerCase())).size)
      .toBe(1000);
    expect(additionalVocabulary.every((item) => item.translation.trim().length > 0))
      .toBe(true);
    expect(
      additionalVocabulary.every((item) => /^\/.+\/$/.test(item.pronunciation)),
    ).toBe(true);
    expect(counts).toEqual({
      a1: 163,
      a2: 165,
      b1: 168,
      b2: 168,
      c1: 168,
      c2: 168,
    });
  });
});

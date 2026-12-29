import { isSameContent, planWord, type AppliedContent, type StoredWord } from './word-content-plan';

const entry: AppliedContent = {
  word: 'behavior',
  partOfSpeech: 'noun',
  translations: ['xulq-atvor', 'xatti-harakat'],
  definition: 'the way that someone acts',
  example: 'Good behavior helps everyone.',
};
const machine = { word: 'behavior', translation: "o'zini tutish" };
const untouched: StoredWord = {
  value: 'behavior',
  partOfSpeech: 'unknown',
  definition: "o'zini tutish",
  translations: ["o'zini tutish"],
  examples: [],
};
const finished: StoredWord = {
  value: 'behavior',
  partOfSpeech: 'noun',
  definition: entry.definition,
  translations: entry.translations,
  examples: [entry.example],
};

describe('planWord', () => {
  it('replaces all machine-made text', () => {
    expect(planWord(entry, untouched, machine)).toEqual({
      partOfSpeech: 'noun',
      translations: entry.translations,
      definition: entry.definition,
      example: { value: entry.example },
      kept: [],
    });
  });

  it('changes nothing on a finished word', () => {
    expect(planWord(entry, finished, machine)).toEqual({ kept: [] });
  });

  it('keeps every part that a person edited', () => {
    const edited: StoredWord = {
      value: 'Behaviour',
      partOfSpeech: 'verb',
      definition: 'my own definition',
      translations: ['odob'],
      examples: ['My own example.'],
    };
    expect(planWord(entry, edited, machine)).toEqual({
      kept: ['spelling', 'part of speech', 'translation', 'definition'],
    });
  });

  it('keeps a translation that a person added next to the machine-made one', () => {
    const stored = { ...untouched, translations: ["o'zini tutish", 'odob'] };
    const plan = planWord(entry, stored, machine);
    expect(plan.translations).toBeUndefined();
    expect(plan.kept).toEqual(['translation']);
  });

  it('does not bring back an example that a person removed', () => {
    expect(planWord(entry, { ...finished, examples: [] }, machine).example).toBeUndefined();
    expect(planWord(entry, { ...finished, examples: [] }, machine, entry).example).toBeUndefined();
  });

  it('brings a later correction, but only where the earlier text still stands', () => {
    const corrected: AppliedContent = {
      ...entry,
      translations: ['xulq'],
      definition: 'how a person acts',
      example: 'Her behavior was good.',
    };
    expect(planWord(corrected, finished, machine, entry)).toEqual({
      translations: ['xulq'],
      definition: 'how a person acts',
      example: { value: 'Her behavior was good.', replaces: entry.example },
      kept: [],
    });
    const edited = { ...finished, definition: 'mine', examples: ['Mine.'] };
    expect(planWord(corrected, edited, machine, entry)).toEqual({
      translations: ['xulq'],
      kept: ['definition'],
    });
  });

  it('sees when the text in the code is new', () => {
    expect(isSameContent(entry, { ...entry })).toBe(true);
    expect(isSameContent(entry, { ...entry, translations: ['xulq-atvor'] })).toBe(false);
  });
});

import { isTranslation, reviewChoices } from './review-choices';

describe('reviewChoices', () => {
  const others = [['kitob'], ['non'], ['suv'], ['uy'], ['bormoq'], ['kelmoq'], ['yemoq']];

  it('offers the translation once, with three wrong ones', () => {
    const choices = reviewChoices(['do‘st', 'o‘rtoq'], others);
    expect(choices).toHaveLength(4);
    expect(new Set(choices).size).toBe(4);
    expect(choices.filter((item) => isTranslation(item, ['do‘st', 'o‘rtoq']))).toEqual(['do‘st']);
  });

  it('never offers a second right answer', () => {
    // "mate" is also "do'st", with another apostrophe, so its words are left out.
    const choices = reviewChoices(['do‘st'], [['og‘ayni', "Do'st"], ['non']]);
    expect(choices.sort()).toEqual(['do‘st', 'non']);
  });

  it('puts a verb among verbs', () => {
    expect(reviewChoices(['ichmoq'], others).every((item) => item.endsWith('moq'))).toBe(true);
  });

  it('puts the right answer in every place', () => {
    const places = new Set(
      Array.from({ length: 200 }, () => reviewChoices(['non'], [['a'], ['b'], ['c']]).indexOf('non')),
    );
    expect(places.size).toBe(4);
  });
});

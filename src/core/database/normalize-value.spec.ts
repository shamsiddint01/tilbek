import { normalizeValue } from './normalize-value';

describe('normalizeValue', () => {
  it('normalizes compatibility characters, whitespace, and case', () => {
    expect(normalizeValue('  Ｈello   WORLD  ')).toBe('hello world');
  });

  it.each(['qo‘l', 'qo’l', 'qoʻl', 'qoʼl', 'qo`l', "qo'l"])(
    'reads %s as the same word',
    (value) => {
      expect(normalizeValue(value)).toBe("qo'l");
    },
  );
});

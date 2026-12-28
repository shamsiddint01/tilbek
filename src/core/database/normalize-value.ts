/** Uzbek o‘ and g‘ are typed with many different apostrophes; search treats them as one. */
const apostrophes = /[\u2018\u2019\u02BB\u02BC\u0060\u00B4]/g;

export function normalizeValue(value: string): string {
  return value
    .replace(apostrophes, "'")
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

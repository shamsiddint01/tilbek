/** Plain data, also used by the learner app's demo mode. */
export interface DemoWordDetails {
  domain: readonly [title: string, parent?: string];
  property: readonly [category: string, value: string];
  collocations: readonly string[];
  phrase?: readonly [value: string, notes: string];
  relation?: readonly [type: 'hyponym' | 'partHolonym' | 'seeAlso', word: string];
}

/** Related words must live in the same demo dictionary as the word itself. */
export const demoWordDetails: Record<string, DemoWordDetails> = {
  apple: {
    domain: ['Fruit', 'Food'],
    property: ['Countability', 'countable'],
    collocations: ['eat an apple', 'apple juice', 'apple tree'],
    phrase: ['the apple of someone’s eye', 'A person someone loves very much.'],
  },
  book: {
    domain: ['Education'],
    property: ['Countability', 'countable'],
    collocations: ['read a book', 'open a book', 'library book'],
    phrase: ['by the book', 'Strictly following the rules.'],
    relation: ['hyponym', 'dictionary'],
  },
  bright: {
    domain: ['Light'],
    property: ['Gradability', 'gradable'],
    collocations: ['bright light', 'bright colour', 'bright future'],
    phrase: ['look on the bright side', 'To find something good in a bad situation.'],
    relation: ['seeAlso', 'daylight'],
  },
  friend: {
    domain: ['People'],
    property: ['Countability', 'countable'],
    collocations: ['close friend', 'make friends', 'best friend'],
    phrase: ['a friend in need is a friend indeed', 'Someone who helps you in trouble is a real friend.'],
  },
  learn: {
    domain: ['Education'],
    property: ['Transitivity', 'transitive or intransitive'],
    collocations: ['learn a language', 'learn quickly', 'learn from mistakes'],
    phrase: ['learn by heart', 'To remember something word for word.'],
    relation: ['seeAlso', 'book'],
  },
  morning: {
    domain: ['Time'],
    property: ['Countability', 'countable or uncountable'],
    collocations: ['early morning', 'in the morning', 'every morning'],
    phrase: ['good morning', 'A greeting used before noon.'],
    relation: ['partHolonym', 'day'],
  },
  peaceful: {
    domain: ['Feelings'],
    property: ['Gradability', 'gradable'],
    collocations: ['peaceful village', 'peaceful protest', 'peaceful sleep'],
    relation: ['seeAlso', 'comfortable'],
  },
  travel: {
    domain: ['Travel'],
    property: ['Transitivity', 'transitive or intransitive'],
    collocations: ['travel abroad', 'travel by train', 'travel the world'],
    phrase: ['travel light', 'To take very little luggage.'],
    relation: ['seeAlso', 'camping'],
  },
};

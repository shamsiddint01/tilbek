import { distance } from '../games/listening-words'

/** How well one word of the text was read or written. */
export type Mark = 'right' | 'near' | 'missed'

/** Below this the word is offered for the daily review. */
export const goodScore = 70

export interface Checked {
  /** 100 without mistakes; every mistake takes its share of the words away. */
  score: number
  /** The words as they are written in the text, in order. */
  words: { text: string; mark: Mark }[]
  /** What was heard or typed. */
  given: string
}

const contractions: [RegExp, string][] = [
  // A forgotten apostrophe is not a mistake.
  [/\b(do|does|did|is|are|was|were|have|has|had|would|could|should|must)nt\b/g, "$1n't"],
  [/\b(ca|wo)nt\b/g, "$1n't"],
  [/\b(i)(m|ve)\b/g, "$1'$2"],
  [/\b(you|they)(re|ve|ll)\b/g, "$1'$2"],
  [/\b(that|what|there)s\b/g, "$1's"],
  [/\bwon't\b/g, 'will not'],
  [/\bcan't\b|\bcannot\b/g, 'can not'],
  [/\bshan't\b/g, 'shall not'],
  [/\blet's\b/g, 'let us'],
  [/n't\b/g, ' not'],
  [/'m\b/g, ' am'],
  [/'re\b/g, ' are'],
  [/'ve\b/g, ' have'],
  [/'ll\b/g, ' will'],
  [/'d\b/g, ' would'],
  [/\b(it|he|she|that|what|where|there|who|here|how)'s\b/g, '$1 is'],
]

const small = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
]
const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety']

/** Browsers write "six" as "6". */
function numberWords(value: number): string {
  if (value < 20) return small[value]
  if (value < 100) return `${tens[Math.floor(value / 10)]} ${value % 10 ? small[value % 10] : ''}`
  if (value < 1000) {
    return `${small[Math.floor(value / 100)]} hundred ${value % 100 ? numberWords(value % 100) : ''}`
  }
  return `${numberWords(Math.floor(value / 1000))} thousand ${value % 1000 ? numberWords(value % 1000) : ''}`
}

/** British and American spelling are both right. */
function oneSpelling(word: string): string {
  return word
    .replace(/^(col|fav|flav|hon|hum|lab|neighb|behavi|rum|harb|arm|vap)our/, '$1or')
    .replace(/^(.{3,})is(e|es|ed|er|ers|ing|ation|ations)$/, '$1iz$2')
    .replace(/yse(d|s)?$/, 'yze$1')
    .replace(/^(cent|theat|met|lit|kilomet)re(s?)$/, '$1er$2')
    .replace(/^(travel|cancel|model|label)l(ed|ing|er|ers)$/, '$1$2')
    .replace(/^(defen|licen|offen)ce$/, '$1se')
    .replace(/^grey$/, 'gray')
    .replace(/^programme(s?)$/, 'program$1')
    .replace(/^(practi)(?:c|s|z)e(d|s)?$/, '$1ce$2')
    .replace(/^ok$/, 'okay')
}

/** The words of a text without capital letters and punctuation, in one spelling. */
export function plainWords(text: string): string[] {
  let plain = text.normalize('NFKC').toLowerCase().replace(/[’‘`´]/g, "'")
  for (const [short, long] of contractions) plain = plain.replace(short, long)
  return plain
    .replace(/(\d),(?=\d{3})/g, '$1')
    .replace(/(\d):00\b/g, '$1')
    .replace(/%/g, ' percent ')
    .replace(/\d+/g, (digits) => (digits.length < 7 ? ` ${numberWords(Number(digits))} ` : digits))
    .replace(/'/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map(oneSpelling)
}

/** Words that sound the same. Nobody can hear which of them was said. */
const soundAlike = [
  'to too two', 'for four', 'see sea', 'there their', 'here hear', 'right write', 'know no', 'son sun',
  'buy by bye', 'eight ate', 'one won', 'our hour', 'meet meat', 'week weak', 'wear where', 'whole hole',
  'new knew', 'read red', 'blue blew', 'be bee', 'flower flour', 'piece peace', 'plane plain', 'road rode',
  'sale sail', 'tail tale', 'wait weight', 'way weigh', 'wood would', 'break brake', 'dear deer', 'fair fare',
  'hair hare', 'mail male', 'pair pear', 'some sum', 'stare stair', 'steal steel', 'through threw', 'waste waist',
  'war wore', 'weather whether', 'which witch', 'allowed aloud', 'board bored', 'cell sell', 'cent sent scent',
  'course coarse', 'die dye', 'fourth forth', 'great grate', 'higher hire', 'idol idle', 'made maid', 'main mane',
  'morning mourning', 'night knight', 'pause paws', 'principal principle', 'rain reign', 'role roll', 'scene seen',
  'site sight cite', 'sole soul', 'stationary stationery', 'tide tied', 'compliment complement',
].map((group) => group.split(' '))

const soundsSame = (a: string, b: string) =>
  soundAlike.some((group) => group.includes(a) && group.includes(b))

const missedCost = 1
const extraCost = 0.5

/** 0 for the same word, less than 1 for one that is close, 1 for another word. */
function mistake(expected: string, given: string, bySound: boolean): number {
  if (expected === given || (bySound && soundsSame(expected, given))) return 0
  const share = distance(expected, given) / Math.max(expected.length, given.length)
  return share > 0.5 ? missedCost : Math.max(0.25, share)
}

/**
 * Lines up the given words with the text, so that one missed word does not make
 * all the words after it wrong.
 * `bySound`: "sea" is as good as "see".
 */
export function check(text: string, given: string, bySound: boolean): Checked {
  const words = text.split(/\s+/).filter((word) => plainWords(word).length > 0)
  const expected = words.flatMap((word, index) => plainWords(word).map((value) => ({ index, value })))
  const heard = plainWords(given)

  type Step = { cost: number; back: [number, number] }
  const table: Step[][] = []
  for (let i = 0; i <= expected.length; i += 1) {
    table.push([])
    for (let j = 0; j <= heard.length; j += 1) {
      const steps: Step[] = i === 0 && j === 0 ? [{ cost: 0, back: [0, 0] }] : []
      const from = (di: number, dj: number, cost: number) =>
        steps.push({ cost: table[i - di][j - dj].cost + cost, back: [i - di, j - dj] })
      if (i > 0 && j > 0) from(1, 1, mistake(expected[i - 1].value, heard[j - 1], bySound))
      // "ice cream" and "icecream" are the same.
      if (i > 1 && j > 0 && expected[i - 2].value + expected[i - 1].value === heard[j - 1]) from(2, 1, 0)
      if (i > 1 && j > 0 && heard[j - 1] === 'its' && expected[i - 2].value === 'it' && expected[i - 1].value === 'is') from(2, 1, 0)
      if (i > 0 && j > 1 && heard[j - 2] + heard[j - 1] === expected[i - 1].value) from(1, 2, 0)
      if (i > 0) from(1, 0, missedCost)
      if (j > 0) from(0, 1, extraCost)
      table[i].push(steps.reduce((best, step) => (step.cost < best.cost ? step : best)))
    }
  }

  const marks = words.map((): Mark => 'right')
  let [i, j] = [expected.length, heard.length]
  while (i > 0 || j > 0) {
    const { back, cost } = table[i][j]
    const lost = cost - table[back[0]][back[1]].cost
    if (i > back[0] && lost > 0) {
      const { index } = expected[i - 1]
      if (lost >= missedCost) marks[index] = 'missed'
      else if (marks[index] === 'right') marks[index] = 'near'
    }
    ;[i, j] = back
  }

  const { cost } = table[expected.length][heard.length]
  const score = Math.round(100 * Math.max(0, 1 - cost / Math.max(1, expected.length)))
  return {
    // A long text must not round one mistake away.
    score: cost > 0 ? Math.min(99, score) : 100,
    words: words.map((word, index) => ({ text: word, mark: marks[index] })),
    given,
  }
}

/** The browser gives several guesses of what was said; the closest one counts. */
export function checkBest(text: string, guesses: readonly string[]): Checked {
  return guesses
    .map((guess) => check(text, guess, true))
    .reduce((best, next) => (next.score > best.score ? next : best))
}

import { shuffle } from './game-words'
import type { GameWord } from './game-words'

/** How many letters must change to turn one word into the other. */
export function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i]
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + Number(a[i - 1] !== b[j - 1]))
    }
    row = next
  }
  return row[b.length]
}

/** The word among the three that look most like it. Words that sound the same are left out. */
export function similarWords(word: GameWord, pool: readonly GameWord[]): string[] {
  const likeness = (other: GameWord) => {
    const [a, b] = [word.english.toLowerCase(), other.english.toLowerCase()]
    return distance(a, b) / Math.max(a.length, b.length) - (a[0] === b[0] ? 0.15 : 0)
  }
  const others = pool
    .filter(({ id, pronunciation }) => id !== word.id && !(pronunciation && pronunciation === word.pronunciation))
    .sort((a, b) => likeness(a) - likeness(b))
    .slice(0, 3)
  return shuffle([word, ...others]).map(({ english }) => english)
}

/** Capital letters and extra spaces are not mistakes. */
export function isSameWord(typed: string, word: string): boolean {
  const fold = (value: string) =>
    value.normalize('NFKC').replace(/[’‘`]/g, "'").trim().replace(/\s+/g, ' ').toLowerCase()
  return fold(typed) === fold(word)
}

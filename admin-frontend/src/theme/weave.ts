/**
 * Turns a word into an atlas (ikat) pattern. The same word always gives the
 * same pattern: its letters pick the motif, the colours and the size.
 */

/** Threads across one repeat of the pattern; it is mirrored in the middle. */
export const tileWidth = 48

export interface Weave {
  height: number
  ground: string
  /** From the outside in. */
  rings: { color: string; path: string }[]
}

/** How far a motif reaches at distance `u` (0 middle, 1 edge). */
const motifs: ((u: number) => number)[] = [
  (u) => 1 - u, // lozenge
  (u) => Math.sqrt(1 - u * u), // pomegranate
  (u) => 0.5 + 0.5 * Math.cos(Math.PI * u), // almond
  (u) => (1 - u) * (Math.floor(u * 8) % 2 ? 0.62 : 1), // comb
  (u) => Math.max(1 - u * 1.9, 0.62 * Math.sqrt(Math.max(0, 1 - ((u - 0.62) / 0.36) ** 2))), // ram's horn
]

const palettes = [
  ['indigo', 'white', 'pomegranate', 'saffron', 'indigo'],
  ['pomegranate', 'saffron', 'indigo', 'white', 'turquoise'],
  ['white', 'indigo', 'saffron', 'pomegranate', 'white'],
  ['turquoise', 'white', 'indigo', 'saffron', 'pomegranate'],
  ['saffron', 'pomegranate', 'white', 'turquoise', 'indigo'],
  ['white', 'pomegranate', 'turquoise', 'saffron', 'indigo'],
  ['indigo', 'turquoise', 'saffron', 'white', 'pomegranate'],
  ['pomegranate', 'white', 'turquoise', 'indigo', 'saffron'],
  ['saffron', 'indigo', 'white', 'pomegranate', 'turquoise'],
  ['turquoise', 'saffron', 'pomegranate', 'white', 'indigo'],
]

function seedOf(word: string) {
  let hash = 2166136261
  for (const letter of word.trim().toLowerCase()) {
    hash = Math.imul(hash ^ letter.codePointAt(0)!, 16777619)
  }
  return hash >>> 0
}

function randomFrom(seed: number) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let value = Math.imul(state ^ (state >>> 15), 1 | state)
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

export function weave(word: string): Weave {
  const random = randomFrom(seedOf(word))
  const pick = <T,>(items: T[]) => items[Math.floor(random() * items.length)]
  const main = pick(motifs)
  const side = pick(motifs)
  const [ground, ...colors] = pick(palettes)
  const count = 3 + Math.floor(random() * 2)
  const height = 60 + Math.min(word.trim().length, 12) * 3
  const middle = height / 2
  const half = tileWidth / 2

  const rings = colors.slice(0, count).map((color, index) => {
    const size = 1 - index / count
    let path = ''
    for (let thread = 0; thread < half; thread += 1) {
      const reach = (motif: (u: number) => number, u: number, scale: number) => {
        const inside = u / (size * scale)
        if (inside >= 1) return 0
        // Dyed threads never line up exactly; that is the soft edge of atlas.
        return Math.max(0, middle * size * scale * motif(inside) + (random() - 0.5) * 3.2)
      }
      const u = (thread + 0.5) / half
      const tall = reach(main, u, 0.92)
      const corner = reach(side, 1 - u, 0.55)
      for (const x of [half + thread, half - 1 - thread]) {
        if (tall > 0.4) path += bar(x, middle - tall, tall * 2)
        if (corner > 0.4) path += bar(x, 0, corner) + bar(x, height - corner, corner)
      }
    }
    return { color, path }
  })
  return { height, ground, rings }
}

const bar = (x: number, y: number, height: number) =>
  `M${x} ${y.toFixed(1)}h1v${height.toFixed(1)}h-1z`

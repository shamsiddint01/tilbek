export interface Spot {
  row: number
  column: number
}

export interface PlacedWord {
  id: number
  letters: string
  spots: Spot[]
}

export interface LetterGrid {
  /** Rows of upper-case letters. */
  rows: string[][]
  placed: PlacedWord[]
}

export const gridSize = 9

const directions = [
  { row: 0, column: 1 },
  { row: 1, column: 0 },
  { row: 1, column: 1 },
]

const pickFrom = <T,>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]

/** Hides the words: to the right, down or slantwise. They may cross on a shared letter. */
export function hideWords(words: { id: number; english: string }[]): LetterGrid {
  // The longest first, while there is most room. A crowded try starts over.
  const order = [...words].sort((a, b) => b.english.length - a.english.length)
  for (;;) {
    const rows: string[][] = Array.from({ length: gridSize }, () => Array(gridSize).fill(''))
    const placed: PlacedWord[] = []
    for (const { english, id } of order) {
      const letters = english.toUpperCase()
      const spots = findRoom(rows, letters)
      if (!spots) break
      spots.forEach(({ column, row }, index) => (rows[row][column] = letters[index]))
      placed.push({ id, letters, spots })
    }
    if (placed.length === words.length) {
      return {
        placed,
        rows: rows.map((row) => row.map((letter) => letter || pickFrom([...'ABCDEFGHIKLMNOPRSTUVWY']))),
      }
    }
  }
}

function findRoom(rows: string[][], letters: string): Spot[] | null {
  for (let tries = 0; tries < 100; tries += 1) {
    const step = pickFrom(directions)
    const reach = (used: number) => gridSize - used * (letters.length - 1)
    const start = {
      row: Math.floor(Math.random() * reach(step.row)),
      column: Math.floor(Math.random() * reach(step.column)),
    }
    const spots = [...letters].map((_, index) => ({
      row: start.row + step.row * index,
      column: start.column + step.column * index,
    }))
    if (spots.every(({ column, row }, index) => ['', letters[index]].includes(rows[row][column]))) {
      return spots
    }
  }
  return null
}

/** The letters from one spot to another, if they are in one straight line. */
export function lineBetween(from: Spot, to: Spot): Spot[] {
  const down = to.row - from.row
  const right = to.column - from.column
  if (down !== 0 && right !== 0 && Math.abs(down) !== Math.abs(right)) return []
  const length = Math.max(Math.abs(down), Math.abs(right))
  return Array.from({ length: length + 1 }, (_, index) => ({
    row: from.row + Math.sign(down) * index,
    column: from.column + Math.sign(right) * index,
  }))
}

export const spotKey = ({ column, row }: Spot) => row * gridSize + column

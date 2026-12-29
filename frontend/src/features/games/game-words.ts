import { searchWords } from '../../services/dictionary'
import type { WordSearchItem } from '../../services/dictionary'

export interface GameWord {
  id: number
  english: string
  translation: string
  /** IPA, where the dictionary has it. */
  pronunciation?: string | null
}

/** `mine`: the learner's own words, mixed with others of the same level while there are few. */
export type GameLevel = 'mine' | 'a1' | 'a2' | 'b1' | 'b2' | 'c1' | 'c2'
export const gameLevels: GameLevel[] = ['mine', 'a1', 'a2', 'b1', 'b2', 'c1', 'c2']

const fold = (value: string) => value.normalize('NFKC').trim().toLowerCase()

/** No English word and no translation comes twice, or a round could have two right answers. */
function distinct(items: WordSearchItem[], fits: (english: string) => boolean): GameWord[] {
  const seen = new Set<string>()
  return items.flatMap(({ id, pronunciation, translations, value }) => {
    const english = value.trim()
    const meanings = translations.map((translation) => fold(translation.value))
    if (!meanings[0] || !fits(english)) return []
    const keys = [`en ${fold(english)}`, ...meanings.map((meaning) => `uz ${meaning}`)]
    if (keys.some((key) => seen.has(key))) return []
    keys.forEach((key) => seen.add(key))
    return [{ id, english, translation: translations[0].value.trim(), pronunciation }]
  })
}

export async function loadGameWords(
  count: number,
  level: GameLevel,
  fits: (english: string) => boolean,
  signal?: AbortSignal,
): Promise<GameWord[]> {
  const pick = async (cefrLevel?: string, progress?: 'practised') =>
    (await searchWords({ cefrLevel, progress, random: true, pageSize: 100 }, signal)).items
  if (level !== 'mine') return distinct(await pick(level), fits).slice(0, count)

  const mine = await pick(undefined, 'practised')
  const words = distinct(mine, fits)
  if (words.length >= count * 2) return words.slice(0, count)
  // With few own words, new ones fill half of the round, or every round would be the same.
  const own = new Set(words.slice(0, Math.ceil(count / 2)).map(({ id }) => id))
  const others = await pick(mine[0]?.cefrLevel ?? 'a1')
  return distinct([...mine.filter(({ id }) => own.has(id)), ...others], fits).slice(0, count)
}

export function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1))
    ;[result[index], result[other]] = [result[other], result[index]]
  }
  return result
}

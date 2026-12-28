import { searchWords } from '../../services/dictionary'
import type { WordSearchItem, WordSearchOptions } from '../../services/dictionary'
import { shuffleVocabulary } from './game-logic'
import type { ChoiceWord } from './game-logic'

export const gameCefrLevels = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'] as const

export type GameCefrLevel = (typeof gameCefrLevels)[number]
export type GameCefrFilter = GameCefrLevel | 'all'

function isGameCefrLevel(level: string): level is GameCefrLevel {
  return gameCefrLevels.some((candidate) => candidate === level)
}

export function isGameCefrFilter(value: string): value is GameCefrFilter {
  return value === 'all' || isGameCefrLevel(value)
}

export interface GameVocabulary {
  /** The words to translate. */
  words: ChoiceWord[]
  /** These words and more of the same level, for the wrong answers. */
  pool: ChoiceWord[]
}

/** Enough words to find three wrong answers for each one. */
const smallestPool = 24

/** Words the learner already works on come first; others of the same level fill the rest. */
export async function loadNinjaGameVocabulary(
  wordCount: number,
  levelFilter: GameCefrFilter,
  signal?: AbortSignal,
): Promise<GameVocabulary> {
  // A few extra, because a word can be in more than one dictionary.
  const pick = async (options: WordSearchOptions) =>
    (await searchWords({ ...options, random: true, pageSize: Math.min(100, Math.max(40, wordCount * 2)) }, signal))
      .items
  const pool = new Map<string, ChoiceWord>()
  const add = (words: WordSearchItem[]) => {
    for (const word of words) {
      const english = word.value.trim()
      const uzbek = word.translations[0]?.value.trim()
      const key = english.normalize('NFKC').toLocaleLowerCase('en-US')
      if (!english || !uzbek) continue
      const translations = word.translations.map(({ value }) => value)
      const known = pool.get(key)
      if (known) {
        pool.set(key, { ...known, translations: [...known.translations, ...translations] })
      } else {
        pool.set(key, { id: String(word.id), uzbek, english, translations })
      }
    }
  }

  const practised = await pick({
    progress: 'practised',
    cefrLevel: levelFilter === 'all' ? undefined : levelFilter,
  })
  add(practised)
  if (pool.size < Math.max(wordCount, smallestPool)) {
    const levels =
      levelFilter === 'all'
        ? new Set(practised.flatMap(({ cefrLevel }) => cefrLevel ?? []))
        : new Set([levelFilter])
    const others = await Promise.all(
      [...(levels.size > 0 ? levels : ['a1'])].map((cefrLevel) => pick({ cefrLevel })),
    )
    add(shuffleVocabulary(others.flat()))
  }
  const found = Math.min(wordCount, pool.size)
  if (pool.size < smallestPool) add(await pick({}))
  const all = [...pool.values()]
  return { words: all.slice(0, found), pool: all }
}

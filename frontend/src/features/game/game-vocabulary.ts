import type {
  MeaningResponse,
  TranslationResponse,
  WordResponse,
} from '../../services/dictionary'
import type { ProgressResponse } from '../../services/progress'
import type { NinjaVocabularyPair } from './game-data'
import { shuffleVocabulary } from './game-logic'

export const gameCefrLevels = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'] as const

export type GameCefrLevel = (typeof gameCefrLevels)[number]
export type GameCefrFilter = GameCefrLevel | 'all'

export interface NinjaVocabularyCatalog {
  words: readonly WordResponse[]
  translations: readonly TranslationResponse[]
  meanings: readonly MeaningResponse[]
  progress: readonly ProgressResponse[]
}

interface CatalogEntry {
  pair: NinjaVocabularyPair
  wordId: number
  level?: GameCefrLevel
}

function isGameCefrLevel(level: string): level is GameCefrLevel {
  return gameCefrLevels.some((candidate) => candidate === level)
}

export function isGameCefrFilter(value: string): value is GameCefrFilter {
  return value === 'all' || isGameCefrLevel(value)
}

function getCatalogEntries(
  catalog: NinjaVocabularyCatalog,
): CatalogEntry[] {
  const translationByWordId = new Map<number, string>()
  for (const translation of [...catalog.translations].sort(
    (left, right) => left.position - right.position,
  )) {
    const value = translation.value.trim()
    if (value && !translationByWordId.has(translation.wordId)) {
      translationByWordId.set(translation.wordId, value)
    }
  }

  const levelByWordId = new Map<number, GameCefrLevel>()
  for (const meaning of [...catalog.meanings].sort(
    (left, right) => left.position - right.position,
  )) {
    const level = meaning.cefrLevel?.trim().toLowerCase()
    if (
      level &&
      isGameCefrLevel(level) &&
      !levelByWordId.has(meaning.wordId)
    ) {
      levelByWordId.set(meaning.wordId, level)
    }
  }

  return catalog.words.flatMap((word) => {
    const english = word.value.trim()
    const uzbek = translationByWordId.get(word.id)
    if (!english || !uzbek) return []

    return [
      {
        pair: {
          id: String(word.id),
          uzbek,
          english,
        },
        wordId: word.id,
        level: levelByWordId.get(word.id),
      },
    ]
  })
}

function getUniqueWords(entries: readonly CatalogEntry[]): CatalogEntry[] {
  const seen = new Set<string>()
  return entries.filter(({ pair }) => {
    const key = pair.english
      .normalize('NFKC')
      .trim()
      .toLocaleLowerCase('en-US')
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export function selectNinjaGameVocabulary(
  catalog: NinjaVocabularyCatalog,
  wordCount: number,
  levelFilter: GameCefrFilter,
): NinjaVocabularyPair[] {
  const entries = getCatalogEntries(catalog)
  const usedWordIds = new Set(
    catalog.progress
      .filter(
        ({ status }) => status === 'learning' || status === 'mastered',
      )
      .map(({ wordId }) => wordId),
  )
  const usedEntries = getUniqueWords(
    entries.filter(
      ({ level, wordId }) =>
        usedWordIds.has(wordId) &&
        (levelFilter === 'all' || level === levelFilter),
    ),
  )
  const selectedUsed = shuffleVocabulary(usedEntries).slice(0, wordCount)
  const selectedIds = new Set(selectedUsed.map(({ wordId }) => wordId))
  const fallbackLevels =
    levelFilter === 'all'
      ? [...new Set(usedEntries.flatMap(({ level }) => (level ? [level] : [])))]
      : [levelFilter]
  const targetFallbackLevels = fallbackLevels.length > 0 ? fallbackLevels : ['a1']
  const selectedKeys = new Set(
    selectedUsed.map(({ pair }) =>
      pair.english.normalize('NFKC').trim().toLocaleLowerCase('en-US'),
    ),
  )
  const fallbackEntries = getUniqueWords(
    entries.filter(
      ({ level, pair, wordId }) =>
        level !== undefined &&
        targetFallbackLevels.includes(level) &&
        !selectedIds.has(wordId) &&
        !selectedKeys.has(
          pair.english.normalize('NFKC').trim().toLocaleLowerCase('en-US'),
        ),
    ),
  )
  const selectedFallback = shuffleVocabulary(fallbackEntries).slice(
    0,
    Math.max(0, wordCount - selectedUsed.length),
  )

  return shuffleVocabulary([
    ...selectedUsed.map(({ pair }) => pair),
    ...selectedFallback.map(({ pair }) => pair),
  ])
}

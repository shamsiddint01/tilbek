import { isTranslation, reviewChoices } from '../../../../src/features/learning/review-choices'
import { normalizeValue } from '../../../../src/core/database/normalize-value'
import { searchWords } from '../../services/dictionary'
import type { WordSearchItem } from '../../services/dictionary'

export const testLevels = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'] as const
export type TestLevel = (typeof testLevels)[number]

export const wordsPerLevel = 5
/** With this many misses the test ends, and learning starts at that level. */
export const missesAllowed = 2

export interface TestQuestion {
  id: number
  english: string
  translation: string
  choices: string[]
}

const valuesOf = (word: WordSearchItem) => word.translations.map(({ value }) => value)

/** Only words with their own definition: the others have a translation nobody has checked yet. */
function canAsk(word: WordSearchItem) {
  const own = valuesOf(word)
  return (
    own.length > 0 &&
    Boolean(word.definition) &&
    !isTranslation(word.definition!, own) &&
    // "DVD" is "DVD disk": the answer would be written in the question.
    !own.some((value) => normalizeValue(value).includes(normalizeValue(word.value)))
  )
}

/** The questions of one level. Fewer than `wordsPerLevel` when the dictionary has too few words. */
export async function loadQuestions(level: TestLevel, signal?: AbortSignal): Promise<TestQuestion[]> {
  const { items } = await searchWords({ cefrLevel: level, pageSize: 100, random: true }, signal)
  const words = items.filter(canAsk)
  return words.slice(0, wordsPerLevel).map((word) => ({
    id: word.id,
    english: word.value,
    translation: valuesOf(word)[0],
    choices: reviewChoices(
      valuesOf(word),
      words.filter(({ id }) => id !== word.id).map(valuesOf),
    ),
  }))
}

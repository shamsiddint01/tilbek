import { listPracticeSentences } from '../../services/dictionary'
import { gameLevels, loadGameWords } from '../games/game-words'
import type { GameLevel } from '../games/game-words'

export type PracticeLevel = Exclude<GameLevel, 'mine'>
export const practiceLevels = gameLevels.filter((level): level is PracticeLevel => level !== 'mine')

export const practiceKinds = ['sentences', 'words'] as const
export type PracticeKind = (typeof practiceKinds)[number]

export const roundLength = 5

export interface PracticeItem {
  /** The word of the dictionary that the text comes from. */
  wordId: number
  word: string
  translation: string
  /** What is read aloud or written down: the word or a sentence with it. */
  text: string
}

export async function loadPracticeItems(
  level: PracticeLevel,
  kind: PracticeKind,
  signal?: AbortSignal,
): Promise<PracticeItem[]> {
  if (kind === 'words') {
    const words = await loadGameWords(roundLength, level, (english) => /^[a-z][a-z' -]*$/i.test(english), signal)
    return words.map(({ english, id, translation }) => ({ wordId: id, word: english, translation, text: english }))
  }
  const sentences = await listPracticeSentences(level, roundLength, signal)
  return sentences.map(({ sentence, translation, word, wordId }) => ({
    wordId,
    word,
    translation: translation ?? '',
    text: sentence.trim(),
  }))
}

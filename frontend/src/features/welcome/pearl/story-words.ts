import { photoOf } from '../../../components/words/word-pictures'

/** The cards around the pearl. All of them are A1 and A2 words of the dictionary. */
export const storyWords = [
  { word: 'butterfly', translation: 'kapalak' },
  { word: 'book', translation: 'kitob' },
  { word: 'architecture', translation: 'arxitektura' },
  { word: 'apple', translation: 'olma' },
  { word: 'dog', translation: 'it' },
  { word: 'coffee', translation: 'qahva' },
  { word: 'balloon', translation: 'shar' },
  { word: 'bridge', translation: 'ko‘prik' },
].map((card) => ({ ...card, photo: photoOf(card.word)?.src ?? '' }))

export type StoryWord = (typeof storyWords)[number]

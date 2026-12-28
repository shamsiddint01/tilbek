import credits from '../../assets/photo-credits.json'
import { scenes } from './scenes'

export interface PhotoCredit {
  word: string
  author: string
  title: string
  source: string
}

const files = import.meta.glob<string>('../../assets/words/*.webp', {
  eager: true,
  import: 'default',
  query: '?url',
})

/** Every photo is under this licence, which asks for the author's name. */
export const photoLicence = 'https://creativecommons.org/licenses/by/2.0/'
export const photoCredits: PhotoCredit[] = credits

const photos = new Map(
  photoCredits.map((credit) => [
    credit.word,
    { credit, src: files[`../../assets/words/${credit.word}.webp`] },
  ]),
)

/** The photo of a noun, if there is one. */
export function photoOf(word: string) {
  return photos.get(word.trim().toLowerCase())
}

/** The moving drawing of an adjective, if there is one. */
export function sceneOf(word: string) {
  const key = word.trim().toLowerCase()
  return Object.hasOwn(scenes, key) ? scenes[key] : undefined
}

/** Splits a list, so that words without a picture leave no gaps between the tiles. */
export function byPicture<T>(items: T[], wordOf: (item: T) => string) {
  return [
    items.filter((item) => hasPicture(wordOf(item))),
    items.filter((item) => !hasPicture(wordOf(item))),
  ]
}

export function hasPicture(word: string) {
  return Boolean(photoOf(word) ?? sceneOf(word))
}

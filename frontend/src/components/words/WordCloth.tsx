import { cn } from '../../lib/cn'
import { photoOf, sceneOf } from './word-pictures'
import './words.css'

/** A photo of a noun or a moving drawing of an adjective; nothing for other words. */
export function WordPicture({ className, word }: { className?: string; word: string }) {
  const photo = photoOf(word)
  if (photo) {
    return (
      <img
        alt=""
        className={cn('word-picture', className)}
        decoding="async"
        height="480"
        loading="lazy"
        src={photo.src}
        width="480"
      />
    )
  }
  const scene = sceneOf(word)
  if (!scene) return null
  return (
    <svg
      aria-hidden="true"
      className={cn('word-picture scene', `scene--${scene.ground}`, className)}
      focusable="false"
      viewBox="0 0 120 120"
    >
      {scene.drawing}
    </svg>
  )
}

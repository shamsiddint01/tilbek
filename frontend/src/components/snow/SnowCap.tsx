import { useWinter } from './snow'
import './snow.css'

/** Snow lying on a button. It slides off when the button is used and slowly gathers again. */
export function SnowCap() {
  if (!useWinter()) return null
  return (
    <span aria-hidden="true" className="snow-cap">
      <svg preserveAspectRatio="none" viewBox="0 0 100 14">
        <path d="M2 9C1 4 8 2 14 4 19 0 30 0 36 3 44 0 55 1 60 3 68 0 80 0 85 4 93 2 99 4 98 9 96 13 91 10 88 10 85 10 84 14 80 14 76 14 77 10 72 10H48C43 10 44 13 40 13 36 13 37 10 33 10H20C16 10 17 14 13 14 9 14 10 10 7 10 5 10 3 12 2 9Z" />
      </svg>
    </span>
  )
}

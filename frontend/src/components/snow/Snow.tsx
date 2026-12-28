import type { CSSProperties } from 'react'
import { flakeShapes } from './flakes'
import { useWinter } from './snow'
import './snow.css'

// Fixed numbers that look random, so every render places the flakes alike.
const flakes = Array.from({ length: 26 }, (_, index) => ({
  left: (index * 37 + 5) % 100,
  size: [22, 13, 9][index % 3],
  fall: 11 + ((index * 7) % 9),
  start: -((index * 5.3) % 20),
  sway: 2.6 + (index % 4) * 0.7,
}))

/** Winter only. Put it in a positioned box; it falls behind the content. */
export function Snow() {
  if (!useWinter()) return null
  return (
    <div aria-hidden="true" className="snow">
      {flakes.map(({ fall, left, size, start, sway }, index) => (
        <span
          key={index}
          style={
            {
              '--fall': `${fall}s`,
              '--start': `${start}s`,
              '--sway': `${sway}s`,
              left: `${left}%`,
            } as CSSProperties
          }
        >
          <svg height={size} viewBox="0 0 9 9" width={size}>
            <path d={flakeShapes[index % 3]} />
          </svg>
        </span>
      ))}
    </div>
  )
}

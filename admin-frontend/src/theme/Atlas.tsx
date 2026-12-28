import { useId, useMemo } from 'react'
import { cn } from '../lib/cn'
import { tileWidth, weave } from './weave'

/** `raw` silk has no dye; a mastered word has every colour. */
export type Dye = 'raw' | 'new' | 'learning' | 'mastered'

interface AtlasProps {
  word: string
  dye?: Dye
  /** Width of one repeat in pixels. */
  repeat?: number
  className?: string
}

const dyedShare = { raw: 0, new: 0.25, learning: 0.6, mastered: 1 }

/** The word's own silk. Decoration only: say the status in text next to it. */
export function Atlas({ className, dye = 'mastered', repeat = 144, word }: AtlasProps) {
  const id = `atlas${useId().replace(/\W/g, '')}`
  const { ground, height, rings } = useMemo(() => weave(word), [word])
  const scale = repeat / tileWidth
  // Colour starts in the heart of the motif and spreads outwards.
  const dyed = Math.ceil(rings.length * dyedShare[dye])
  return (
    <svg aria-hidden="true" className={cn('atlas', className)} focusable="false">
      <defs>
        <pattern
          height={height}
          id={id}
          patternTransform={`scale(${scale})`}
          patternUnits="userSpaceOnUse"
          width={tileWidth}
          x="0"
          y="0"
        >
          <rect
            className={`silk silk--${dye === 'mastered' ? ground : 'raw-0'}`}
            height={height}
            width={tileWidth}
          />
          {rings.map(({ color, path }, index) => (
            <path
              className={`silk silk--${index >= rings.length - dyed ? color : `raw-${(index + 1) % 3}`}`}
              d={path}
              key={index}
            />
          ))}
        </pattern>
      </defs>
      <rect fill={`url(#${id})`} height="100%" width="100%" />
    </svg>
  )
}

import type { CSSProperties } from 'react'
import { cn } from '../../lib/cn'
import { Atlas } from '../../theme/Atlas'
import type { Dye } from '../../theme/Atlas'
import './silk.css'

export interface SilkLength {
  id: number
  word: string
  dye: Dye
}

/** Lengths of silk side by side, as on a market stall. They roll down one after another. */
export function SilkRail({ className, lengths }: { className?: string; lengths: SilkLength[] }) {
  return (
    <ul className={cn('silk-rail', className)}>
      {lengths.map(({ dye, id, word }, index) => (
        <li key={id} style={{ '--letters': word.length, '--order': index } as CSSProperties}>
          <Atlas dye={dye} repeat={lengths.length > 8 ? 72 : 132} word={word} />
          <span>{word}</span>
        </li>
      ))}
    </ul>
  )
}

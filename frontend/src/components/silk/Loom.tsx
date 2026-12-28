import { cn } from '../../lib/cn'
import { Atlas } from '../../theme/Atlas'
import type { Dye } from '../../theme/Atlas'
import './silk.css'

interface LoomProps {
  word: string
  /** How the silk looks before it is woven. */
  dye: Dye
  /** Weaves the full colours over it, line by line. */
  woven: boolean
  repeat?: number
}

/** A word's silk on the loom. Decoration only: say the result in text next to it. */
export function Loom({ dye, repeat = 200, word, woven }: LoomProps) {
  return (
    <div aria-hidden="true" className={cn('loom', woven && 'loom--woven')}>
      <Atlas dye={dye} repeat={repeat} word={word} />
      {woven && (
        <>
          <div className="loom__cloth">
            <Atlas repeat={repeat} word={word} />
          </div>
          <div className="loom__line">
            <i />
          </div>
        </>
      )}
    </div>
  )
}

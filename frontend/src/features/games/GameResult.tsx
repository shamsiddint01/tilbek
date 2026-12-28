import { Check, X } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Celebrate } from '../../components/motion/Celebrate'
import { AddMissed } from './AddMissed'
import './games.css'

interface ResultWord {
  id: number
  english: string
  translation: string
}

interface GameResultProps {
  title: string
  detail?: string
  words: ResultWord[]
  /** Words to offer for the daily review. Leave out when a game cannot tell. */
  missed?: number[]
  onAgain?: () => void
  /** A good result: throw some colour. */
  celebrate?: boolean
  children?: ReactNode
}

export function GameResult({ celebrate, children, detail, missed, onAgain, title, words }: GameResultProps) {
  const { t } = useTranslation()
  return (
    <div className="game-result">
      {celebrate && <Celebrate />}
      <div role="status">
        <h2>{title}</h2>
        {detail && <p>{detail}</p>}
      </div>
      <div className="game-result__actions">
        {onAgain && <Button autoFocus onClick={onAgain}>{t('games.again')}</Button>}
        {missed && <AddMissed wordIds={missed} />}
        {children}
      </div>
      <ul className="game-words">
        {words.map(({ english, id, translation }, index) => {
          const isMissed = missed?.includes(id)
          return (
            <li key={id} style={{ '--index': index } as CSSProperties}>
              <Link lang="en" to={`/dictionary?search=${encodeURIComponent(english)}`}>{english}</Link>
              <span>{translation}</span>
              {missed && (isMissed
                ? <X aria-label={t('games.missed')} className="is-missed" size={18} />
                : <Check aria-label={t('games.known')} className="is-known" size={18} />)}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

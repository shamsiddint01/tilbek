import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../components/ui/Button'
import { Celebrate } from '../../components/motion/Celebrate'
import { FinishedRound } from '../progress/FinishedRound'
import { AddMissed } from './AddMissed'
import { RoundReview } from './RoundReview'
import type { ReviewWord } from './RoundReview'
import './games.css'

interface GameResultProps {
  title: string
  detail?: string
  words: ReviewWord[]
  /** Share of right tries, where it is not the share of right words. */
  accuracy?: number
  /** Words to offer for the daily review. Leave out when a game cannot tell. */
  missed?: number[]
  onAgain?: () => void
  /** Count this round for the achievements. */
  counts?: boolean
  /** A good result: throw some colour. */
  celebrate?: boolean
  children?: ReactNode
}

export function GameResult({ accuracy, celebrate, children, counts, detail, missed, onAgain, title, words }: GameResultProps) {
  const { t } = useTranslation()
  return (
    <div className="game-result">
      {celebrate && <Celebrate />}
      <div role="status">
        <h2>{title}</h2>
        {detail && <p>{detail}</p>}
      </div>
      {counts && <FinishedRound activity="game" />}
      <div className="game-result__actions">
        {onAgain && <Button autoFocus onClick={onAgain}>{t('games.again')}</Button>}
        {missed && <AddMissed wordIds={missed} />}
        {children}
      </div>
      {words.length > 0 && <RoundReview accuracy={accuracy} words={words} />}
    </div>
  )
}

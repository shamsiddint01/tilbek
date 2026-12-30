import { useState } from 'react'
import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Celebrate } from '../../components/motion/Celebrate'
import { CountUp } from '../../components/motion/CountUp'
import { Button } from '../../components/ui/Button'
import { GlassCard } from '../../components/ui/GlassCard'
import { cn } from '../../lib/cn'
import { AddMissed } from '../games/AddMissed'
import { ListeningItem } from './ListeningItem'
import { FinishedRound } from '../progress/FinishedRound'
import type { PracticeItem, PracticeKind } from './practice-items'
import type { Skill } from './PracticePage'
import { goodScore } from './score'
import type { Checked } from './score'
import { SpeakingItem } from './SpeakingItem'
import { MarkedText } from './Verdict'

interface PracticeRoundProps {
  items: PracticeItem[]
  kind: PracticeKind
  onAgain: () => void
  skill: Skill
}

export function PracticeRound({ items, kind, onAgain, skill }: PracticeRoundProps) {
  const { t } = useTranslation()
  /** The answer to every text that is done; null for a skipped one. */
  const [answers, setAnswers] = useState<(Checked | null)[]>([])
  const scores = answers.map((answer) => answer?.score ?? 0)
  const item = items[answers.length]

  if (!item) {
    const average = Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length)
    return (
      <GlassCard className="game-table">
        <div className="game-result">
          {average >= goodScore && <Celebrate />}
          <div role="status">
            <p>{t('practice.average')}</p>
            <h2 className={cn('practice-score', average < goodScore && 'is-low')} dir="ltr">
              <CountUp value={average} /> <small>/ 100</small>
            </h2>
          </div>
          {answers.some(Boolean) && <FinishedRound activity={skill} />}
          <div className="game-result__actions">
            <Button autoFocus onClick={onAgain}>{t('practice.newRound')}</Button>
            <AddMissed wordIds={items.filter((_, index) => scores[index] < goodScore).map(({ wordId }) => wordId)} />
          </div>
          <ol className="practice-list">
            {items.map(({ text, translation, word, wordId }, index) => (
              <li key={wordId} style={{ '--index': index } as CSSProperties}>
                <b className={scores[index] < goodScore ? 'is-low' : undefined}>{scores[index]}</b>
                <div>
                  {answers[index] ? (
                    <MarkedText checked={answers[index]} />
                  ) : (
                    <p dir="ltr" lang="en">{text}</p>
                  )}
                  {scores[index] < 100 && (
                    <p>
                      {answers[index]?.given ? (
                        <>
                          {skill === 'speaking' ? t('practice.heard') : t('games.listening.given')}{' '}
                          <bdi lang="en">{answers[index].given}</bdi>
                        </>
                      ) : (
                        t('practice.skipped')
                      )}
                    </p>
                  )}
                  <p>
                    {kind === 'sentences' && <span lang="en">{word}: </span>}
                    <span lang="uz">{translation}</span>
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </GlassCard>
    )
  }

  const Item = skill === 'speaking' ? SpeakingItem : ListeningItem
  return (
    <GlassCard className="game-table">
      <p className="game-count"><bdi dir="ltr">{answers.length + 1} / {items.length}</bdi></p>
      <Item
        item={item}
        key={item.wordId}
        kind={kind}
        onDone={(answer) => setAnswers([...answers, answer])}
      />
    </GlassCard>
  )
}

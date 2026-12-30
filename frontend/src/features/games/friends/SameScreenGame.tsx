import { useQuery } from '@tanstack/react-query'
import { Check, X } from 'lucide-react'
import * as m from 'motion/react-m'
import { useEffect, useEffectEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { buildQuestions } from '../../../../../src/features/game/rooms/questions'
import type { Question } from '../../../../../src/features/game/rooms/questions'
import { Button } from '../../../components/ui/Button'
import { ErrorState } from '../../../components/ui/ErrorState'
import { GlassCard } from '../../../components/ui/GlassCard'
import { Loading } from '../../../components/ui/Loading'
import { cn } from '../../../lib/cn'
import { searchWords } from '../../../services/dictionary'
import type { GameLevel } from '../game-words'
import { GameResult } from '../GameResult'
import { answerMotion } from '../../../components/motion/answer-motion'
import { ScoreBar } from './ScoreBar'
import { errorText } from '../../../lib/error-text'

const questionCount = 10
const answerShownMs = 2200
const keys = [
  ['1', '2', '3', '4'],
  ['7', '8', '9', '0'],
]

interface SameScreenGameProps {
  level: GameLevel
  names: [string, string]
  onLeave: () => void
}

/** Two people at one keyboard or one phone: the first right answer wins the point. */
export function SameScreenGame({ level, names, onLeave }: SameScreenGameProps) {
  const { t } = useTranslation()
  const questions = useQuery({
    queryKey: ['same-screen-game', level],
    queryFn: async ({ signal }) => {
      const { items } = await searchWords({ cefrLevel: level, random: true, pageSize: 40 }, signal)
      return buildQuestions(
        items.map(({ id, translations, value }) => ({
          id,
          value: value.trim(),
          translations: translations.map((translation) => translation.value.trim()).filter(Boolean),
        })),
        questionCount,
      )
    },
    staleTime: Infinity,
    gcTime: 0,
    refetchOnReconnect: false,
  })

  if (questions.isFetching) return <Loading label={t('common.loading')} />
  if (questions.isError) {
    return (
      <GlassCard className="content-card">
        <ErrorState
          description={errorText(questions.error)}
          onRetry={() => void questions.refetch()}
          title={t('common.loadError')}
        />
      </GlassCard>
    )
  }
  if (!questions.data?.length) {
    return (
      <GlassCard className="game-message">
        <p role="status">{t('games.fewWords')}</p>
        <Button onClick={onLeave} variant="secondary">{t('games.friends.back')}</Button>
      </GlassCard>
    )
  }
  return (
    <SharedRound
      key={questions.dataUpdatedAt}
      names={names}
      onAgain={() => void questions.refetch()}
      onLeave={onLeave}
      questions={questions.data}
    />
  )
}

interface SharedRoundProps {
  names: [string, string]
  questions: Question[]
  onAgain: () => void
  onLeave: () => void
}

function SharedRound({ names, onAgain, onLeave, questions }: SharedRoundProps) {
  const { t } = useTranslation()
  const [index, setIndex] = useState(0)
  /** What each side chose for this question. */
  const [chosen, setChosen] = useState<(number | null)[]>([null, null])
  /** Who won each question; null when nobody did. */
  const [winners, setWinners] = useState<(number | null)[]>([])

  const question = questions[index] as Question | undefined
  const isShown = winners.length > index
  const scores = [0, 1].map((side) => winners.filter((winner) => winner === side).length)

  function answer(side: number, choice: number) {
    if (!question || isShown || chosen[side] !== null || choice >= question.choices.length) return
    const next = chosen.map((value, other) => (other === side ? choice : value))
    setChosen(next)
    if (choice === question.answer) setWinners([...winners, side])
    else if (next.every((value) => value !== null)) setWinners([...winners, null])
  }

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.repeat) return
    keys.forEach((side, player) => {
      const choice = side.indexOf(event.key)
      if (choice >= 0) answer(player, choice)
    })
  })
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event)
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [])

  useEffect(() => {
    if (!isShown) return
    const timer = window.setTimeout(() => {
      setIndex((current) => current + 1)
      setChosen([null, null])
    }, answerShownMs)
    return () => window.clearTimeout(timer)
  }, [isShown])

  if (!question) {
    return (
      <GlassCard className="game-table">
        <GameResult
          celebrate
          detail={t('games.friends.score', { first: scores[0], second: scores[1] })}
          onAgain={onAgain}
          title={
            scores[0] === scores[1]
              ? t('games.friends.draw')
              : t('games.friends.wins', { name: names[scores[0] > scores[1] ? 0 : 1] })
          }
          words={questions.map(({ answer: right, choices, word, wordId }) => ({
            id: wordId,
            english: word,
            translation: choices[right],
          }))}
        >
          <Button onClick={onLeave} variant="ghost">{t('games.friends.back')}</Button>
        </GameResult>
      </GlassCard>
    )
  }

  return (
    <div className="page-stack">
      <div className="shared">
        {names.map((name, side) => (
          <GlassCard aria-label={name} className="shared__side" key={side}>
            <div className="shared__score">
              <b>{name}</b>
              <strong>{scores[side]}</strong>
              <ScoreBar share={scores[side] / questions.length} tone={side} />
            </div>
            <h2 className="quiz-word" lang="en">{question.word}</h2>
            <div className="quiz-answers" role="group">
              {question.choices.map((choice, option) => (
                <m.button
                  {...answerMotion(
                    isShown && option === question.answer,
                    chosen[side] === option && option !== question.answer,
                  )}
                  className={cn(
                    isShown && option === question.answer && 'is-right',
                    chosen[side] === option && option !== question.answer && 'is-wrong',
                  )}
                  disabled={isShown || chosen[side] !== null}
                  key={choice}
                  lang="uz"
                  onClick={() => answer(side, option)}
                  type="button"
                >
                  {choice}
                  {isShown && option === question.answer ? (
                    <Check aria-hidden="true" size={20} />
                  ) : chosen[side] === option ? (
                    <X aria-hidden="true" size={20} />
                  ) : (
                    <kbd aria-hidden="true">{keys[side][option]}</kbd>
                  )}
                </m.button>
              ))}
            </div>
          </GlassCard>
        ))}
      </div>
      <div className="game-foot">
        <p role="status">
          {isShown
            ? winners[index] === null
              ? t('games.friends.answerWas', { answer: question.choices[question.answer] })
              : t('games.friends.point', { name: names[winners[index]!] })
            : t('games.friends.question', { current: index + 1, total: questions.length })}
        </p>
        <Button onClick={onLeave} variant="ghost">{t('games.friends.leave')}</Button>
      </div>
    </div>
  )
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { ErrorState } from '../../components/ui/ErrorState'
import { GlassCard } from '../../components/ui/GlassCard'
import { Loading } from '../../components/ui/Loading'
import { AnswerChoices } from '../../components/words/AnswerChoices'
import { usePageTitle } from '../../hooks/usePageTitle'
import { cn } from '../../lib/cn'
import { getAuthSession } from '../../services/auth-session'
import { saveLearnerSettings } from '../../services/progress'
import { GameResult } from '../games/GameResult'
import { loadQuestions, missesAllowed, testLevels, wordsPerLevel } from './level-test'
import type { TestLevel, TestQuestion } from './level-test'
import { errorText } from '../../lib/error-text'
import './level-test.css'

/** What was asked, and whether it was found. */
interface Asked extends TestQuestion {
  /** Empty for "I don't know". */
  chosen: string
  known: boolean
}

interface Outcome {
  level: TestLevel
  passedAll: boolean
  asked: Asked[]
}

/** Six steps from A1 to C2: passed ones are filled, the open one is marked. */
function Stairs({ at, passed }: { at: number; passed: number }) {
  const { t } = useTranslation()
  return (
    <ol aria-label={t('welcome.levels')} className="level-steps">
      {testLevels.map((level, index) => (
        <li
          aria-current={index === at ? 'step' : undefined}
          className={cn(index < passed && 'is-passed', index === at && 'is-open')}
          key={level}
          style={{ '--step': index + 1 } as CSSProperties}
        >
          <span>
            {level.toUpperCase()}
            {index < passed && <Check aria-label={t('games.review.right')} size={18} strokeWidth={3} />}
          </span>
        </li>
      ))}
    </ol>
  )
}

export function LevelTestPage() {
  const { t } = useTranslation()
  usePageTitle(t('levelTest.title'))
  /** 0 before the start; a new number is a new test with other words. */
  const [round, setRound] = useState(0)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const start = () => {
    setOutcome(null)
    setRound((number) => number + 1)
  }

  return (
    <div className="page-stack">
      <GlassCard className="level-test">
        {outcome ? (
          <Result onAgain={start} outcome={outcome} />
        ) : round === 0 ? (
          <>
            <div className="level-test__intro">
              <h1>{t('levelTest.title')}</h1>
              <p>{t('levelTest.intro')}</p>
              <p>{t('levelTest.safe')}</p>
              <Button onClick={start}>{t('levelTest.start')}</Button>
            </div>
            <Stairs at={-1} passed={0} />
          </>
        ) : (
          <Questions key={round} onEnd={setOutcome} round={round} />
        )}
      </GlassCard>
    </div>
  )
}

function useQuestions(round: number, level: TestLevel | undefined) {
  return useQuery({
    queryKey: ['level-test', round, level],
    queryFn: ({ signal }) => loadQuestions(level!, signal),
    enabled: level !== undefined,
    // Words must not change in the middle of the test.
    staleTime: Infinity,
    refetchOnReconnect: false,
  })
}

function Questions({ onEnd, round }: { onEnd: (outcome: Outcome) => void; round: number }) {
  const { t } = useTranslation()
  const [place, setPlace] = useState({ level: 0, index: 0 })
  const [asked, setAsked] = useState<Asked[]>([])
  /** The answer to the open question; an empty one means "I don't know". */
  const [chosen, setChosen] = useState<string | null>(null)
  const level = testLevels[place.level]
  const questions = useQuestions(round, level)
  // The next level is ready before this one ends.
  useQuestions(round, testLevels[place.level + 1])

  const tooFew = questions.isSuccess && questions.data.length < wordsPerLevel
  useEffect(() => {
    // Every level before this one was passed, so this is where to start.
    if (tooFew && place.level > 0) onEnd({ level, passedAll: false, asked })
  }, [asked, level, onEnd, place.level, tooFew])

  const question = questions.data?.[place.index]
  const isRight = chosen !== null && chosen === question?.translation

  // Goes on by itself; a missed word stays long enough to read the answer.
  useEffect(() => {
    if (chosen === null || !question) return
    const timer = window.setTimeout(() => {
      const all = [...asked, { ...question, chosen, known: isRight }]
      const misses = all.slice(all.length - place.index - 1).filter(({ known }) => !known).length
      const isLast = place.index === wordsPerLevel - 1
      const isTop = place.level === testLevels.length - 1
      if (misses >= missesAllowed || (isLast && isTop)) {
        onEnd({ level, passedAll: misses < missesAllowed, asked: all })
        return
      }
      setAsked(all)
      setChosen(null)
      setPlace(isLast ? { level: place.level + 1, index: 0 } : { ...place, index: place.index + 1 })
    }, isRight ? 700 : 1700)
    return () => window.clearTimeout(timer)
  }, [asked, chosen, isRight, level, onEnd, place, question])

  if (questions.isError) {
    return (
      <ErrorState
        description={errorText(questions.error)}
        onRetry={() => void questions.refetch()}
        title={t('common.loadError')}
      />
    )
  }
  if (tooFew && place.level === 0) return <p role="status">{t('games.fewWords')}</p>
  if (!question) return <Loading label={t('common.loading')} />

  return (
    <>
      <div className="level-test__ask">
        <p className="game-count">
          {t('levelTest.count', {
            level: level.toUpperCase(),
            current: place.index + 1,
            total: wordsPerLevel,
          })}
        </p>
        <h1 lang="en">{question.english}</h1>
        <p>{t('review.recall')}</p>
        <AnswerChoices
          answer={question.translation}
          choices={question.choices}
          chosen={chosen}
          key={question.id}
          keys
          onChoose={setChosen}
        />
        <Button disabled={chosen !== null} onClick={() => setChosen('')} variant="ghost">
          {t('levelTest.dontKnow')}
        </Button>
        <p className="sr-only" role="status">
          {chosen === null
            ? ''
            : isRight
              ? t('games.right')
              : t('games.answerWas', { answer: question.translation })}
        </p>
      </div>
      <Stairs at={place.level} passed={place.level} />
    </>
  )
}

function Result({ onAgain, outcome }: { onAgain: () => void; outcome: Outcome }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { asked, level, passedAll } = outcome
  const canSave = getAuthSession()?.permissions.includes('learning-progress:update') ?? false
  const { error, isPending, mutate } = useMutation({
    mutationFn: () => saveLearnerSettings({ level }),
    onSuccess: (settings) => queryClient.setQueryData(['learner-settings'], settings),
  })
  useEffect(() => {
    if (canSave) mutate()
  }, [canSave, mutate])

  const at = testLevels.indexOf(level)
  return (
    <>
      <GameResult
        celebrate
        detail={t('levelTest.resultHint')}
        missed={asked.filter(({ known }) => !known).map(({ id }) => id)}
        title={passedAll ? t('levelTest.passedAll') : t('levelTest.result', { level: level.toUpperCase() })}
        words={asked.map(({ chosen, known, ...word }) => ({
          ...word,
          given: known ? undefined : [chosen],
          givenLang: 'uz',
          outcome: known ? 'right' : 'wrong',
        }))}
      >
        {error ? (
          <>
            <p className="inline-error" role="alert">{errorText(error)}</p>
            <Button loading={isPending} onClick={() => mutate()} variant="secondary">
              {t('common.retry')}
            </Button>
          </>
        ) : (
          <Link className="button button--primary" to="/learn">
            {t('levelTest.choose', { level: level.toUpperCase() })}
          </Link>
        )}
        <Button onClick={onAgain} variant="ghost">{t('levelTest.again')}</Button>
      </GameResult>
      <Stairs at={passedAll ? -1 : at} passed={passedAll ? testLevels.length : at} />
    </>
  )
}

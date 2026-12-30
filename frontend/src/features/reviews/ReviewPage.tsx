import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarCheck, CircleHelp } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Loom } from '../../components/silk/Loom'
import { AnswerChoices } from '../../components/words/AnswerChoices'
import { WordPicture } from '../../components/words/WordCloth'
import { SilkRail } from '../../components/silk/SilkRail'
import { PageHeading } from '../../components/layout/PageHeading'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'
import { GlassCard } from '../../components/ui/GlassCard'
import { Loading } from '../../components/ui/Loading'
import { SpeakerButton } from '../../components/ui/SpeakerButton'
import { usePageTitle } from '../../hooks/usePageTitle'
import { answerReview, getActivity } from '../../services/progress'
import type { ReviewItem, ReviewQueue } from '../../services/progress'
import { Atlas } from '../../theme/Atlas'
import { DailyGoal } from '../dashboard/DailyGoal'
import { NewBadges } from '../progress/Badges'
import { canReview, daysUntil, useInDays, useReviews } from './use-reviews'
import { errorText } from '../../lib/error-text'

export function ReviewPage() {
  const { t } = useTranslation()
  usePageTitle(t('review.title'))
  return (
    <div className="page-stack review-page">
      <PageHeading description={t('review.subtitle')} title={t('review.title')} />
      {canReview() ? (
        <Reviews />
      ) : (
        <GlassCard className="content-card">
          <EmptyState
            description={t('review.noAccessHint')}
            icon={<CircleHelp size={25} />}
            title={t('review.noAccess')}
          />
        </GlassCard>
      )}
    </div>
  )
}

function Reviews() {
  const { t } = useTranslation()
  const inDays = useInDays()
  const queue = useReviews()
  // The words of this sitting. Answers change the queue, not this list.
  const [session, setSession] = useState<ReviewItem[] | null>(null)

  // An older copy of the queue can hold words that were answered since.
  const ready = !queue.isFetching && queue.data
  if (!session && ready && queue.data.items.length > 0) {
    setSession(queue.data.items)
  }

  if (session) {
    return (
      <Session
        items={session}
        key={session[0].wordId}
        onContinue={() => {
          setSession(null)
          void queue.refetch()
        }}
        remaining={queue.data?.dueCount ?? 0}
      />
    )
  }
  if (queue.isError) {
    return (
      <GlassCard className="content-card">
        <ErrorState
          description={errorText(queue.error)}
          onRetry={() => void queue.refetch()}
          title={t('common.loadError')}
        />
      </GlassCard>
    )
  }
  if (!ready) return <Loading label={t('common.loading')} />

  const next = queue.data.nextReviewAt
  return (
    <GlassCard className="content-card review-done">
      <EmptyState
        description={
          next
            ? t('review.nextOn', { when: inDays(daysUntil(next)) })
            : t('review.addWords')
        }
        icon={<CalendarCheck size={25} />}
        title={next ? t('review.allDone') : t('review.nothingYet')}
      />
      <div className="review-empty__actions">
        <Link className="button button--primary" to="/learn">{t('habit.newWords')}</Link>
        <Link className="button button--secondary" to="/games">{t('games.nav')}</Link>
      </div>
    </GlassCard>
  )
}

interface SessionProps {
  items: ReviewItem[]
  remaining: number
  onContinue: () => void
}

function Session({ items, onContinue, remaining }: SessionProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [answers, setAnswers] = useState<boolean[]>([])
  const [index, setIndex] = useState(0)
  const [chosen, setChosen] = useState<string | null>(null)
  const item = items[index] as ReviewItem | undefined
  const answered = answers.length > index
  // The translation was found, and the word's silk is on the loom.
  const woven = answered && answers[index]

  function next() {
    setIndex(answers.length)
    setChosen(null)
  }

  const answer = useMutation({
    mutationFn: ({ choice, wordId }: { choice: string; wordId: number }) =>
      answerReview(wordId, choice),
    onSuccess: ({ isCorrect, nextReviewAt }, { choice, wordId }) => {
      queryClient.setQueryData<ReviewQueue>(['reviews'], (queue) =>
        queue && {
          ...queue,
          dueCount: Math.max(0, queue.dueCount - 1),
          nextReviewAt: [queue.nextReviewAt, nextReviewAt].filter(Boolean).sort()[0] ?? null,
          items: queue.items.filter((entry) => entry.wordId !== wordId),
        },
      )
      for (const key of ['learning-progress', 'learning-activity', 'dashboard-overview']) {
        void queryClient.invalidateQueries({ queryKey: [key] })
      }
      setChosen(choice)
      setAnswers((current) => [...current, isCorrect])
    },
  })
  const { isPending, mutate } = answer

  if (!item) {
    return <Result answers={answers} items={items} onContinue={onContinue} remaining={remaining} />
  }

  return (
    <GlassCard className="review-card">
      <div className="review-card__main">
        <div
          aria-label={t('review.progress', { done: answers.length, total: items.length })}
          className="review-marks"
          role="img"
        >
          {items.map(({ word, wordId }, place) => (
            <span
              className={
                place < answers.length
                  ? answers[place] ? 'review-mark--known' : 'review-mark--missed'
                  : place === index ? 'review-mark--current' : undefined
              }
              key={wordId}
            >
              {place < answers.length && (
                <Atlas dye={answers[place] ? 'mastered' : 'raw'} repeat={44} word={word} />
              )}
            </span>
          ))}
        </div>
        <Card
          chosen={chosen}
          error={answer.error ? errorText(answer.error) : undefined}
          isLast={index === items.length - 1}
          item={item}
          key={item.wordId}
          onAnswer={(choice) => mutate({ choice, wordId: item.wordId })}
          onNext={next}
          pending={isPending}
          right={woven}
        />
      </div>
      <div className="review-card__cloth">
        <div className="cloth-patch" key={item.wordId}>
          <Loom dye={woven ? 'new' : 'raw'} word={item.word} woven={woven} />
          {answered && item.sourceLanguage === 'en' && <WordPicture word={item.word} />}
        </div>
      </div>
    </GlassCard>
  )
}

interface CardProps {
  item: ReviewItem
  /** The translation chosen, once it is checked. */
  chosen: string | null
  right: boolean
  isLast: boolean
  pending: boolean
  error?: string
  onAnswer: (choice: string) => void
  onNext: () => void
}

function Card({ chosen, error, isLast, item, onAnswer, onNext, pending, right }: CardProps) {
  const { t } = useTranslation()
  const inDays = useInDays()
  const own = item.meanings.flatMap(({ translations }) => translations)
  const translation = item.choices.find((choice) => own.includes(choice)) ?? ''

  return (
    <>
      <div className="review-word">
        <div className="review-word__title">
          <h2 lang={item.sourceLanguage}>{item.word}</h2>
          <SpeakerButton
            audio={item.audio}
            label={t('common.playPronunciation', { word: item.word })}
            lang={item.sourceLanguage === 'en' ? 'en-US' : item.sourceLanguage}
            unavailableLabel={t('common.speechUnavailable')}
            word={item.word}
          />
        </div>
        <p className="entry__facts">
          {item.pronunciation && <span className="entry__ipa">{item.pronunciation}</span>}
          {item.partOfSpeech !== 'unknown' && (
            <span>
              {t(`word.partOfSpeech.${item.partOfSpeech}`, { defaultValue: item.partOfSpeech })}
            </span>
          )}
        </p>
      </div>

      <div className="review-ask">
        {chosen === null && <p>{t('review.recall')}</p>}
        <AnswerChoices
          answer={translation}
          choices={item.choices}
          chosen={chosen}
          disabled={pending}
          keys
          onChoose={onAnswer}
        />
        {error && <p className="inline-error" role="alert">{error}</p>}
      </div>

      {chosen !== null && (
        <>
          <div className="review-answer">
            {item.meanings.map((meaning) => (
              <div key={meaning.id}>
                {own.length > 1 && (
                  <p className="entry__translation" lang={item.targetLanguage}>
                    {meaning.translations.join(', ')}
                  </p>
                )}
                {!own.includes(meaning.definition) && (
                  <p className="entry__definition" lang={item.sourceLanguage}>{meaning.definition}</p>
                )}
                {meaning.example && (
                  <p className="review-answer__example" lang={item.sourceLanguage}>{meaning.example}</p>
                )}
              </div>
            ))}
          </div>
          <div className="review-woven">
            <p role="status">
              {right
                ? t('review.learned', { when: inDays(item.daysIfCorrect) })
                : t('review.notYet', { answer: translation })}
            </p>
            <Button autoFocus onClick={onNext} type="button">
              {t(isLast ? 'atlas.seeCloth' : 'atlas.nextWord')}
            </Button>
          </div>
        </>
      )}
    </>
  )
}

interface ResultProps extends SessionProps {
  answers: boolean[]
}

function Result({ answers, items, onContinue, remaining }: ResultProps) {
  const { t } = useTranslation()
  const missed = items.filter((_, index) => !answers[index])
  const activity = useQuery({
    queryKey: ['learning-activity'],
    queryFn: ({ signal }) => getActivity(signal),
  })
  const today = activity.isFetching ? undefined : activity.data?.days.at(-1)
  return (
    <GlassCard className="review-result">
      <div aria-hidden="true" className="review-result__cloth">
        <SilkRail
          lengths={items.map(({ word, wordId }, index) => ({
            id: wordId,
            word,
            dye: answers[index] ? 'mastered' : 'raw',
          }))}
        />
      </div>
      <div className="review-result__text">
        <div role="status">
          <h2>{t('review.result', { known: items.length - missed.length, total: items.length })}</h2>
          <p>{t(missed.length > 0 ? 'atlas.clothNote' : 'atlas.clothFull')}</p>
        </div>
        {today && <DailyGoal done={today.reviews} />}
        {today && <NewBadges badges={activity.data?.badges ?? []} today={today.date} />}
        {missed.length > 0 && (
          <div>
            <h3>{t('review.missed')}</h3>
            <ul>
              {missed.map((item) => (
                <li key={item.wordId}>
                  <Link to={`/dictionary?search=${encodeURIComponent(item.word)}`}>{item.word}</Link>
                  <span>{item.meanings[0]?.translations.join(', ')}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="review-result__actions">
          {remaining > 0 && (
            <Button onClick={onContinue} type="button">
              {t('review.more', { count: remaining })}
            </Button>
          )}
          <Link className="button button--secondary" to="/learn">{t('habit.newWords')}</Link>
        </div>
      </div>
    </GlassCard>
  )
}

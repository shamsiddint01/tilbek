import { useQuery } from '@tanstack/react-query'
import * as m from 'motion/react-m'
import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { PageHeading } from '../../components/layout/PageHeading'
import { CountUp } from '../../components/motion/CountUp'
import { GrowingPearl } from '../../components/motion/GrowingPearl'
import { PopText } from '../../components/motion/PopText'
import { Snow } from '../../components/snow/Snow.tsx'
import { SnowCap } from '../../components/snow/SnowCap'
import { Snowman } from '../../components/snow/Snowman'
import { ErrorState } from '../../components/ui/ErrorState'
import { GlassCard } from '../../components/ui/GlassCard'
import { Loading } from '../../components/ui/Loading'
import { usePageTitle } from '../../hooks/usePageTitle'
import { getAuthSession } from '../../services/auth-session'
import { searchWords } from '../../services/dictionary'
import { listProgress } from '../../services/progress'
import type { LearningStatus } from '../../services/progress'
import { WordDeck } from '../../components/words/WordDeck'
import { WordPicture } from '../../components/words/WordCloth'
import { byPicture } from '../../components/words/word-pictures'
import { cn } from '../../lib/cn'
import { formatLongDate } from '../../lib/calendar'
import { useReviews } from '../reviews/use-reviews'
import { FirstWords } from './FirstWords'
import { WordOfDay } from './WordOfDay'
import { ThisWeek } from './ThisWeek'
import { NextAchievements } from '../progress/NextAchievements'
import { errorText } from '../../lib/error-text'

/** Cards that fit next to the heading. */
const deckSize = 5

export function DashboardPage() {
  const { i18n, t } = useTranslation()
  usePageTitle(t('dashboard.title'))
  const [date, setDate] = useState(() =>
    formatLongDate(new Date(), i18n.resolvedLanguage),
  )
  const permissions = getAuthSession()?.permissions ?? []
  const canReadProgress = permissions.includes('learning-progress:get-all')
  const canSaveProgress = permissions.includes('learning-progress:create')

  const reviews = useReviews()
  const dueCount = reviews.data?.dueCount ?? 0

  const overview = useQuery({
    queryKey: ['dashboard-overview'],
    queryFn: async ({ signal }) => {
      const progress = canReadProgress ? 'none' : undefined
      const [notStarted, easy, tracked] = await Promise.all([
        searchWords({ progress, pageSize: 1 }, signal),
        searchWords({ progress, cefrLevel: 'a1', random: true, pageSize: 1 }, signal),
        canReadProgress ? listProgress(signal) : Promise.resolve([]),
      ])
      return {
        notStarted: notStarted.total,
        suggestion: easy.items[0] ?? notStarted.items[0],
        progress: tracked,
      }
    },
  })

  useEffect(() => {
    const updateDate = (language: string) => setDate(formatLongDate(new Date(), language))
    i18n.on('languageChanged', updateDate)
    return () => i18n.off('languageChanged', updateDate)
  }, [i18n])

  if (overview.isPending) {
    return <Loading label={t('common.loading')} />
  }

  if (overview.isError) {
    return (
      <div className="page-stack">
        <PageHeading description={date} title={t('dashboard.greeting')} />
        <GlassCard className="content-card">
          <ErrorState
            description={errorText(overview.error)}
            onRetry={() => void overview.refetch()}
            title={t('common.loadError')}
          />
        </GlassCard>
      </div>
    )
  }

  const canLearn = canReadProgress && canSaveProgress
  const { notStarted, progress, suggestion } = overview.data
  if (canLearn && progress.length === 0) return <FirstWords first />

  const count = (status: LearningStatus) =>
    progress.filter((item) => item.status === status).length
  const shares = [
    { key: 'mastered', value: count('mastered') },
    { key: 'learning', value: count('learning') },
    { key: 'new', value: count('new') },
    { key: 'unstarted', value: notStarted },
  ] as const
  const inProgress = progress
    .filter(({ status }) => status !== 'mastered')
    .sort((a, b) => Number(b.status === 'learning') - Number(a.status === 'learning'))

  const nextWord = inProgress[0]?.word ?? suggestion?.value ?? progress[0]?.word
  const heroWord = nextWord
  const due = reviews.data?.items ?? []
  const deckWords = (due.length > 0 ? due : inProgress.length > 0 ? inProgress : progress)
    .slice(0, deckSize)
    .map(({ word, wordId }) => ({ id: wordId, word }))
  if (deckWords.length === 0 && suggestion) {
    deckWords.push({ id: suggestion.id, word: suggestion.value })
  }
  const wordLink = (word?: string) =>
    word ? `/dictionary?search=${encodeURIComponent(word)}` : '/dictionary'

  const heading = dueCount > 0
    ? t('review.due', { count: dueCount })
    : canLearn
      ? t('habit.caughtUp')
      : heroWord
        ? t('atlas.learnNext', { word: heroWord })
        : t('dashboard.greeting')

  return (
    <div className="page-stack">
      <GlassCard className="home-hero">
        <div className="home-hero__text">
          <Snow />
          <p>{date}</p>
          <div>
            <h1><PopText by="word" key={dueCount} text={heading} /></h1>
            <p>
              {t(
                dueCount > 0
                  ? 'review.dashboardHint'
                  : canLearn
                    ? 'habit.caughtUpHint'
                    : 'atlas.learnNextHint',
              )}
            </p>
            <div className="home-hero__actions">
              {dueCount > 0 && (
                <Link className="button button--primary" to="/reviews">
                  <SnowCap />
                  {t('review.start')}
                </Link>
              )}
              {dueCount === 0 && (
                <Link
                  className="button button--primary"
                  to={canLearn ? '/learn' : wordLink(heroWord)}
                >
                  <SnowCap />
                  {t(canLearn ? 'habit.newWords' : 'atlas.openWord')}
                </Link>
              )}
              <Link
                className="button button--secondary"
                to={dueCount > 0 && canLearn ? '/learn' : canLearn ? '/games' : '/dictionary'}
              >
                {t(dueCount > 0 && canLearn ? 'habit.newWords' : canLearn ? 'games.nav' : 'dashboard.openDictionary')}
              </Link>
            </div>
          </div>
        </div>
        <Snowman />
        {deckWords.length > 0 && !reviews.isPending && <WordDeck words={deckWords} />}
      </GlassCard>

      {canReadProgress && (
        <div className="home-pair">
          <GlassCard className="home-section">
            <div className="home-section__head">
              <h2>{t('dashboard.vocabularyProgress')}</h2>
              <Link to="/statistics">{t('dashboard.openStatistics')}</Link>
            </div>
            <div className="home-pearl">
              <GrowingPearl share={progress.length ? count('mastered') / progress.length : 0} />
              <p>{t('welcome.pearlHint')}</p>
            </div>
            <div aria-hidden="true" className="home-bar">
              {shares.map(({ key, value }) =>
                value > 0 ? (
                  <span className={`is-${key}`} key={key} style={{ '--share': value } as CSSProperties} />
                ) : null,
              )}
            </div>
            <dl className="home-legend">
              {shares.map(({ key, value }) => (
                <div key={key}>
                  <dt>
                    <i aria-hidden="true" className={`is-${key}`} />
                    {t(`dashboard.status.${key}`)}
                  </dt>
                  <dd><CountUp value={value} /></dd>
                </div>
              ))}
            </dl>
          </GlassCard>
          <ThisWeek />
        </div>
      )}

      {canReadProgress && <NextAchievements />}

      <WordOfDay canAdd={canSaveProgress} tracked={new Set(progress.map(({ wordId }) => wordId))} />

      {canReadProgress && (
        <GlassCard className="home-section">
          <div className="home-section__head">
            <h2>{t('atlas.yourWords')}</h2>
            <Link to="/vocabulary">{t('nav.vocabulary')}</Link>
          </div>
          <p>{t(inProgress.length ? 'atlas.yourWordsHint' : 'atlas.noneYet')}</p>
          {inProgress.length > 0 && (
            byPicture(inProgress.slice(0, 12), ({ word }) => word).map((words, plain) =>
              words.length > 0 && (
                <ul className={cn('home-words', plain > 0 && 'home-words--plain')} key={plain}>
                  {words.map(({ status, word, wordId }, index) => (
                    <m.li
                      initial={{ opacity: 0, rotate: index % 2 ? 4 : -4, y: 34 }}
                      key={wordId}
                      transition={{ damping: 16, delay: index * 0.06, stiffness: 190, type: 'spring' }}
                      viewport={{ amount: 0.3, once: true }}
                      whileInView={{ opacity: 1, rotate: 0, y: 0 }}
                    >
                      <Link to={wordLink(word)}>
                        {!plain && (
                          <span className="home-words__picture">
                            <WordPicture word={word} />
                          </span>
                        )}
                        <strong>{word}</strong>
                        <small>{t(`dashboard.status.${status}`)}</small>
                      </Link>
                    </m.li>
                  ))}
                </ul>
              ),
            )
          )}
        </GlassCard>
      )}
    </div>
  )
}

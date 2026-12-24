import { useQuery } from '@tanstack/react-query'
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  Check,
  CircleHelp,
  Clock3,
  GraduationCap,
  Layers3,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ErrorState } from '../../components/ui/ErrorState'
import { GlassCard } from '../../components/ui/GlassCard'
import { Loading } from '../../components/ui/Loading'
import { usePageTitle } from '../../hooks/usePageTitle'
import { getAuthSession } from '../../services/auth-session'
import { listWords } from '../../services/dictionary'
import { listProgress } from '../../services/progress'

function formatDashboardDate(locale?: string) {
  const now = new Date()
  if (locale?.startsWith('uz')) {
    const weekdays = [
      'yakshanba',
      'dushanba',
      'seshanba',
      'chorshanba',
      'payshanba',
      'juma',
      'shanba',
    ]
    const months = [
      'yanvar',
      'fevral',
      'mart',
      'aprel',
      'may',
      'iyun',
      'iyul',
      'avgust',
      'sentabr',
      'oktabr',
      'noyabr',
      'dekabr',
    ]
    return `${weekdays[now.getDay()]}, ${now.getDate()}-${months[now.getMonth()]}`
  }

  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(now)
}

export function DashboardPage() {
  const { i18n, t } = useTranslation()
  usePageTitle(t('dashboard.title'))
  const [date, setDate] = useState(() =>
    formatDashboardDate(i18n.resolvedLanguage),
  )
  const canReadProgress =
    getAuthSession()?.permissions.includes('learning-progress:get-all') ?? false

  const overview = useQuery({
    queryKey: ['dashboard-overview'],
    queryFn: async ({ signal }) => {
      const [words, progress] = await Promise.all([
        listWords(signal),
        canReadProgress ? listProgress(signal) : Promise.resolve(null),
      ])
      return { words, progress }
    },
  })

  useEffect(() => {
    const updateDate = (language: string) => setDate(formatDashboardDate(language))
    i18n.on('languageChanged', updateDate)
    return () => i18n.off('languageChanged', updateDate)
  }, [i18n])

  if (overview.isPending) {
    return <Loading label={t('common.loading')} />
  }

  if (overview.isError) {
    return (
      <div className="page-stack">
        <div className="dashboard-heading">
          <div>
            <p className="dashboard-date">{date}</p>
            <h1 className="dashboard-greeting">{t('dashboard.greeting')}</h1>
          </div>
        </div>
        <GlassCard className="content-card">
          <ErrorState
            description={overview.error.message}
            onRetry={() => void overview.refetch()}
            title={t('common.loadError')}
          />
        </GlassCard>
      </div>
    )
  }

  const { words } = overview.data
  const progress = overview.data.progress ?? []
  const hasProgressAccess = overview.data.progress !== null
  const statusByWord = new Map(progress.map(({ status, wordId }) => [wordId, status]))
  const mastered = progress.filter((item) => item.status === 'mastered').length
  const learning = progress.filter((item) => item.status === 'learning').length
  const newWords = progress.filter((item) => item.status === 'new').length
  const untracked = hasProgressAccess
    ? Math.max(0, words.length - progress.length)
    : null
  const masteredPercent = hasProgressAccess && words.length
    ? Math.round((mastered / words.length) * 100)
    : hasProgressAccess
      ? 0
      : null
  const nextWord =
    (hasProgressAccess
      ? words.find((word) => statusByWord.get(word.id) === 'learning')
      : undefined) ??
    words.find((word) => statusByWord.get(word.id) === 'new') ??
    words.find((word) => !statusByWord.has(word.id)) ??
    words[0]
  const nextWordHref = nextWord
    ? `/dictionary?search=${encodeURIComponent(nextWord.value)}`
    : '/dictionary'

  const stats = [
    { key: 'totalWords', value: words.length, icon: BookOpen },
    { key: 'mastered', value: hasProgressAccess ? mastered : null, icon: Check },
    { key: 'learning', value: hasProgressAccess ? learning : null, icon: GraduationCap },
    {
      key: 'newWords',
      value: untracked === null ? null : newWords + untracked,
      icon: Clock3,
    },
  ] as const

  return (
    <div className="page-stack dashboard-page">
      <header className="dashboard-heading">
        <div>
          <p className="dashboard-date">{date}</p>
          <h1 className="dashboard-greeting">{t('dashboard.greeting')}</h1>
          <p className="dashboard-subtitle">{t('dashboard.subtitle')}</p>
        </div>
        <Link className="dashboard-heading-link" to="/statistics">
          {t('dashboard.openStatistics')}
          <ArrowRight aria-hidden="true" size={16} />
        </Link>
      </header>

      <div className="dashboard-content-grid">
        <main className="dashboard-main-column">
          <section aria-label={t('dashboard.overview')} className="dashboard-feature-grid">
            <GlassCard className="dashboard-resume-card">
              <span className="dashboard-card-kicker">{t('dashboard.continueLearning')}</span>
              <div aria-hidden="true" className="dashboard-resume-art">
                <BookOpen size={42} strokeWidth={1.2} />
              </div>
              <div className="dashboard-resume-copy">
                <h2>
                  {nextWord ? nextWord.value : t('dashboard.noNextWord')}
                </h2>
                <p>
                  {nextWord && hasProgressAccess
                    ? t('dashboard.nextWordStatus', {
                        status: t(
                          `dashboard.status.${statusByWord.get(nextWord.id) ?? 'unstarted'}`,
                        ),
                      })
                    : nextWord
                      ? t('dashboard.availableWord')
                    : t('dashboard.noWords')}
                </p>
                <Link className="dashboard-action-link" to={nextWordHref}>
                  {t('dashboard.openDictionary')}
                  <ArrowRight aria-hidden="true" size={16} />
                </Link>
              </div>
            </GlassCard>

            <GlassCard className="dashboard-goal-card">
              <div
                aria-label={
                  masteredPercent === null
                    ? t('dashboard.progressUnavailable')
                    : t('dashboard.masteredPercent', {
                        percent: masteredPercent,
                      })
                }
                className="dashboard-progress-ring"
                role="img"
                style={
                  {
                    '--progress': `${masteredPercent ?? 0}%`,
                  } as CSSProperties
                }
              >
                <div>
                  <strong>
                    {masteredPercent === null ? '—' : `${masteredPercent}%`}
                  </strong>
                  <span>
                    {hasProgressAccess
                      ? t('dashboard.mastered')
                      : t('dashboard.progressUnavailable')}
                  </span>
                </div>
              </div>
              <div className="dashboard-goal-copy">
                <span className="dashboard-card-kicker">
                  {t('dashboard.learningSummary')}
                </span>
                <h2>{t('dashboard.vocabularyProgress')}</h2>
                <p>{t('dashboard.masteredCount', {
                  mastered: hasProgressAccess ? mastered : '—',
                  total: words.length,
                })}</p>
              </div>
            </GlassCard>
          </section>

          <GlassCard className="dashboard-plan-card">
            <div className="dashboard-section-heading">
              <div>
                <span className="dashboard-card-kicker">{t('dashboard.workspace')}</span>
                <h2>{t('dashboard.quickActions')}</h2>
              </div>
              <span className="dashboard-count">
                {t('dashboard.trackedWords', {
                  count: hasProgressAccess ? progress.length : '—',
                })}
              </span>
            </div>
            <div className="dashboard-action-grid">
              <Link className="dashboard-action-card" to="/translator">
                <span className="dashboard-action-icon">
                  <GraduationCap aria-hidden="true" size={21} />
                </span>
                <strong>{t('nav.translator')}</strong>
                <span>{t('dashboard.actionTranslator')}</span>
                <span className="dashboard-action-start">
                  {t('dashboard.start')}
                  <ArrowRight aria-hidden="true" size={14} />
                </span>
              </Link>
              <Link className="dashboard-action-card" to="/dictionary">
                <span className="dashboard-action-icon">
                  <BookOpen aria-hidden="true" size={21} />
                </span>
                <strong>{t('nav.dictionary')}</strong>
                <span>{t('dashboard.actionDictionary')}</span>
                <span className="dashboard-action-start">
                  {t('dashboard.start')}
                  <ArrowRight aria-hidden="true" size={14} />
                </span>
              </Link>
              <Link className="dashboard-action-card" to="/vocabulary">
                <span className="dashboard-action-icon">
                  <Bookmark aria-hidden="true" size={21} />
                </span>
                <strong>{t('nav.vocabulary')}</strong>
                <span>{t('dashboard.actionVocabulary')}</span>
                <span className="dashboard-action-start">
                  {t('dashboard.start')}
                  <ArrowRight aria-hidden="true" size={14} />
                </span>
              </Link>
            </div>
          </GlassCard>

          <section aria-label={t('dashboard.overview')} className="dashboard-stat-grid">
            {stats.map(({ icon: Icon, key, value }) => (
              <GlassCard className="dashboard-stat-card" key={key}>
                <span className="dashboard-stat-icon">
                  <Icon aria-hidden="true" size={20} />
                </span>
                <strong>
                  {value === null
                    ? '—'
                    : value.toLocaleString(i18n.resolvedLanguage)}
                </strong>
                <span>{t(`dashboard.${key}`)}</span>
              </GlassCard>
            ))}
          </section>
          <p className="data-note">{t('dashboard.dataNote')}</p>
        </main>

        <aside aria-label={t('dashboard.learningSummary')} className="dashboard-rail">
          <GlassCard className="dashboard-rail-card">
            <div className="dashboard-rail-heading">
              <span className="dashboard-action-icon">
                <Layers3 aria-hidden="true" size={19} />
              </span>
              <h2>{t('dashboard.learningSummary')}</h2>
            </div>
            <div className="dashboard-status-list">
              <div>
                <span>{t('dashboard.status.learning')}</span>
                <strong>{hasProgressAccess ? learning : '—'}</strong>
              </div>
              <div>
                <span>{t('dashboard.status.new')}</span>
                <strong>{hasProgressAccess ? newWords : '—'}</strong>
              </div>
              <div>
                <span>{t('dashboard.status.unstarted')}</span>
                <strong>{untracked ?? '—'}</strong>
              </div>
            </div>
            <Link className="dashboard-action-link" to="/statistics">
              {t('dashboard.viewProgress')}
              <ArrowRight aria-hidden="true" size={15} />
            </Link>
          </GlassCard>

          <GlassCard className="dashboard-rail-card dashboard-rail-focus">
            <span className="dashboard-action-icon">
              <CircleHelp aria-hidden="true" size={19} />
            </span>
            <span className="dashboard-card-kicker">{t('dashboard.nextStep')}</span>
            <h2>{t('dashboard.focusTitle')}</h2>
            <p>{t('dashboard.focusDescription')}</p>
            <Link className="dashboard-action-link" to={nextWordHref}>
              {t('dashboard.openDictionary')}
              <ArrowRight aria-hidden="true" size={15} />
            </Link>
          </GlassCard>
        </aside>
      </div>
    </div>
  )
}

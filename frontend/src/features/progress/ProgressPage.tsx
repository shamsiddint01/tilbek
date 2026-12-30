import { useQuery } from '@tanstack/react-query'
import { Activity, Check, Clock3, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { PageHeading } from '../../components/layout/PageHeading'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'
import { GlassCard } from '../../components/ui/GlassCard'
import { Loading } from '../../components/ui/Loading'
import { StatCard } from '../../components/ui/StatCard'
import { StatusBadge } from '../../components/ui/StatusBadge'
import { usePageTitle } from '../../hooks/usePageTitle'
import { listProgress } from '../../services/progress'
import { ActivityOverview } from '../activity/ActivityOverview'
import { reviewOrder, useReviewDate } from '../reviews/use-reviews'
import { errorText } from '../../lib/error-text'

type ProgressFilter = 'all' | 'new' | 'learning' | 'mastered'

export function ProgressPage() {
  const { t } = useTranslation()
  const [filter, setFilter] = useState<ProgressFilter>('all')
  const reviewDate = useReviewDate()
  usePageTitle(t('progress.title'))

  const progressQuery = useQuery({
    queryKey: ['learning-progress'],
    queryFn: ({ signal }) => listProgress(signal),
  })
  const { error, isPending } = progressQuery
  const progress = [...(progressQuery.data ?? [])].sort(reviewOrder)
  const filtered = filter === 'all'
    ? progress
    : progress.filter((item) => item.status === filter)
  const summary = [
    { key: 'all', label: t('progress.totalTracked'), count: progress.length, icon: Activity },
    { key: 'new', label: t('dashboard.status.new'), count: progress.filter((item) => item.status === 'new').length, icon: Clock3 },
    { key: 'learning', label: t('dashboard.status.learning'), count: progress.filter((item) => item.status === 'learning').length, icon: RotateCcw },
    { key: 'mastered', label: t('dashboard.status.mastered'), count: progress.filter((item) => item.status === 'mastered').length, icon: Check },
  ]

  if (isPending) return <Loading label={t('common.loading')} />

  if (error) {
    return (
      <div className="page-stack">
        <PageHeading description={t('progress.subtitle')} title={t('progress.title')} />
        <GlassCard className="content-card">
          <ErrorState
            description={errorText(error)}
            onRetry={() => void progressQuery.refetch()}
            title={t('common.loadError')}
          />
        </GlassCard>
      </div>
    )
  }

  return (
    <div className="page-stack">
      <PageHeading
        description={t('progress.subtitle')}
        title={t('progress.title')}
      />

      <ActivityOverview />

      <section aria-label={t('progress.overview')} className="stat-grid">
        {summary.map(({ count, icon, key, label }) => (
          <StatCard
            compact
            icon={icon}
            key={key}
            label={label}
            tone={key === 'mastered' ? 'green' : key === 'learning' ? 'blue' : 'cyan'}
            value={count}
          />
        ))}
      </section>

      <GlassCard className="progress-table-card">
        <div className="table-heading">
          <div>
            <p className="panel-eyebrow">{t('progress.libraryStatus')}</p>
            <h2>{t('progress.words')}</h2>
          </div>
          <div aria-label={t('progress.filter')} className="filter-tabs" role="group">
            {(['all', 'new', 'learning', 'mastered'] as const).map((value) => (
              <button
                aria-pressed={filter === value}
                className={filter === value ? 'filter-tab filter-tab--active' : 'filter-tab'}
                key={value}
                onClick={() => setFilter(value)}
                type="button"
              >
                {t(`progress.filters.${value}`)}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="progress-empty">
            <EmptyState
              description={t(progress.length === 0 ? 'progress.emptyDescription' : 'progress.filterEmpty')}
              icon={<Activity size={24} />}
              title={t(progress.length === 0 ? 'progress.emptyTitle' : 'progress.filterEmptyTitle')}
            />
          </div>
        ) : (
          <div className="progress-rows">
            {filtered.map((item) => (
              <div className="progress-row" key={item.wordId}>
                <div className="progress-row__word">
                  <Link to={`/dictionary?search=${encodeURIComponent(item.word)}`}>{item.word}</Link>
                  <span>{reviewDate(item)}</span>
                </div>
                <StatusBadge
                  label={t(`dashboard.status.${item.status}`)}
                  status={item.status}
                />
              </div>
            ))}
          </div>
        )}
      </GlassCard>
      <p className="data-note">{t('progress.dataNote')}</p>
    </div>
  )
}

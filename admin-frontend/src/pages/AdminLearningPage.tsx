import { useQuery } from '@tanstack/react-query'
import { ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { CountUp } from '../components/motion/CountUp'
import { ErrorState } from '../components/ui/ErrorState'
import { GlassCard } from '../components/ui/GlassCard'
import { PageHeading } from '../components/ui/PageHeading'
import { Panel } from '../components/ui/Panel'
import { SkeletonBlock } from '../components/ui/Skeleton'
import { usePageTitle } from '../hooks/usePageTitle'
import { RequirePermission } from '../layout/RequirePermission'
import { adminApi } from '../services/admin'
import { WORD_GAPS } from '../services/words'
import { UserIdentity } from './AdminWidgets'
import { useAdminAccess, useErrorMessage, useFormatters } from './admin-utils'
import { BarChart, ChartLegend } from './charts'

export function AdminLearningPage() {
  return (
    <RequirePermission permission="admin-panel:view">
      <Learning />
    </RequirePermission>
  )
}

function Learning() {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const errorMessage = useErrorMessage()
  const { can } = useAdminAccess()
  usePageTitle(t('sa.tabs.learning'))

  const query = useQuery({
    queryKey: ['admin-learning'],
    queryFn: ({ signal }) => adminApi.learning(signal),
  })
  const data = query.data
  const seesUser = can('user:get-by-id')
  const seesWords = can('word:get-all')
  const answers: [string, string] = [t('sa.learning.right'), t('sa.learning.wrong')]

  return (
    <div className="sa-page">
      <PageHeading title={t('sa.tabs.learning')}>
        <p className="page-heading__description">{t('sa.learning.subtitle')}</p>
      </PageHeading>

      {query.isPending ? (
        <><SkeletonBlock label={t('common.loading')} /><SkeletonBlock /></>
      ) : !data ? (
        <GlassCard className="content-card">
          <ErrorState
            description={errorMessage(query.error)}
            onRetry={() => void query.refetch()}
            title={t('common.loadError')}
          />
        </GlassCard>
      ) : (
        <>
          <GlassCard className="sa-card">
            <dl className="sa-totals">
              <div>
                <dt>{t('sa.learning.learners')}</dt>
                <dd><CountUp value={data.totals.learners} /></dd>
              </div>
              <div>
                <dt>{t('sa.learning.activeLearners')}</dt>
                <dd><CountUp value={data.totals.activeLearners7d} /></dd>
              </div>
              <div>
                <dt>{t('sa.learning.reviews')}</dt>
                <dd><CountUp value={data.totals.reviews7d} /></dd>
              </div>
              <div>
                <dt>{t('sa.learning.accuracy')}</dt>
                <dd>{data.totals.accuracy7d === null ? '—' : <><CountUp value={Math.round(data.totals.accuracy7d)} />%</>}</dd>
              </div>
            </dl>
          </GlassCard>

          <div className="sa-grid sa-grid--wide">
            <Panel action={<ChartLegend labels={answers} />} note={t('sa.learning.last30Days')} title={t('sa.learning.answers')}>
              {data.days.some((row) => row.reviews > 0) ? (
                <BarChart
                  bars={data.days.map((row) => ({ x: row.day, a: row.correct, b: row.reviews - row.correct }))}
                  formatX={fmt.shortDate}
                  label={t('sa.learning.answers')}
                  seriesLabels={answers}
                />
              ) : (
                <p className="sa-muted">{t('sa.learning.noReviews')}</p>
              )}
            </Panel>
            <Panel note={t('sa.learning.gapsNote')} title={t('sa.learning.gaps')}>
              <ul className="sa-list">
                {WORD_GAPS.map((gap) => {
                  const row = (
                    <>
                      <span>{t(`words.gaps.${gap}`)}</span>
                      <span className="sa-list__meta">
                        <b>{fmt.number(data.gaps[gap])}</b>
                        {seesWords && <ChevronRight aria-hidden="true" className="sa-list__go" size={17} />}
                      </span>
                    </>
                  )
                  return (
                    <li key={gap}>
                      {seesWords
                        ? <Link className="sa-list__row" to={`/words?missing=${gap}`}>{row}</Link>
                        : <div className="sa-list__row">{row}</div>}
                    </li>
                  )
                })}
              </ul>
            </Panel>
          </div>

          <div className="sa-grid">
            <Panel note={t('sa.learning.hardestNote')} title={t('sa.learning.hardest')}>
              {data.hardestWords.length === 0 ? (
                <p className="sa-muted">{t('sa.learning.noReviews')}</p>
              ) : (
                <ul className="sa-bars">
                  {data.hardestWords.map((word) => (
                    <li key={word.id}>
                      <span className="sa-bars__label">
                        {seesWords ? <Link className="sa-link" to={`/words/${word.id}`}>{word.word}</Link> : <span>{word.word}</span>}
                        <span>
                          <span className="sa-muted">{t('sa.learning.reviewCount', { count: word.reviews })}</span>{' '}
                          <b>{Math.round(word.accuracy)}%</b>
                        </span>
                      </span>
                      <span aria-hidden="true" className="sa-bars__track">
                        {word.accuracy > 0 && <span style={{ width: `${word.accuracy}%` }} />}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel note={t('sa.learning.quietNote')} title={t('sa.learning.quiet')}>
              {data.quietLearners.length === 0 ? (
                <p className="sa-muted">{t(data.totals.learners === 0 ? 'sa.learning.noReviews' : 'sa.learning.quietEmpty')}</p>
              ) : (
                <ul className="sa-list">
                  {data.quietLearners.map((user) => {
                    const row = (
                      <>
                        <UserIdentity {...user} />
                        <span className="sa-muted">{fmt.ago(user.lastReviewedAt)}</span>
                      </>
                    )
                    return (
                      <li key={user.id}>
                        {seesUser
                          ? <Link className="sa-list__row" to={`/users/${user.id}`}>{row}</Link>
                          : <div className="sa-list__row">{row}</div>}
                      </li>
                    )
                  })}
                </ul>
              )}
            </Panel>
          </div>
        </>
      )}
    </div>
  )
}

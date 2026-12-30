import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { PageHeading } from '../../components/layout/PageHeading'
import { ErrorState } from '../../components/ui/ErrorState'
import { GlassCard } from '../../components/ui/GlassCard'
import { Loading } from '../../components/ui/Loading'
import { usePageTitle } from '../../hooks/usePageTitle'
import { errorText } from '../../lib/error-text'
import { getActivity } from '../../services/progress'
import { Badges, NextBadges } from './Badges'
import { nextBadges } from './next-badges'

/** Everything a learner has earned, what is closest, and where to earn it. */
export function AchievementsPage() {
  const { t } = useTranslation()
  usePageTitle(t('badges.title'))
  const activity = useQuery({
    queryKey: ['learning-activity'],
    queryFn: ({ signal }) => getActivity(signal),
  })

  if (activity.isPending) return <Loading label={t('common.loading')} />
  if (activity.isError) {
    return (
      <div className="page-stack">
        <PageHeading description={t('badges.hint')} title={t('badges.title')} />
        <GlassCard className="content-card">
          <ErrorState
            description={errorText(activity.error)}
            onRetry={() => void activity.refetch()}
            title={t('common.loadError')}
          />
        </GlassCard>
      </div>
    )
  }

  const { badges } = activity.data
  const next = nextBadges(badges).slice(0, 3)
  return (
    <div className="page-stack">
      <PageHeading
        description={t('badges.earnedCount', {
          value: badges.filter(({ earnedOn }) => earnedOn).length,
          total: badges.length,
        })}
        title={t('badges.title')}
      />
      {next.length > 0 && (
        <GlassCard className="home-section">
          <div className="home-section__head"><h2>{t('badges.next')}</h2></div>
          <NextBadges badges={next} />
        </GlassCard>
      )}
      <Badges badges={badges} />
    </div>
  )
}

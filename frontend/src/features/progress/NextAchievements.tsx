import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { GlassCard } from '../../components/ui/GlassCard'
import { getActivity } from '../../services/progress'
import { NextBadges } from './Badges'
import { nextBadges } from './next-badges'

/** On Home: how many achievements there are, and the three that are closest. */
export function NextAchievements() {
  const { t } = useTranslation()
  const { data } = useQuery({
    queryKey: ['learning-activity'],
    queryFn: ({ signal }) => getActivity(signal),
  })
  // The page of achievements explains errors; Home is complete without this.
  if (!data) return null
  const next = nextBadges(data.badges).slice(0, 3)
  return (
    <GlassCard className="home-section">
      <div className="home-section__head">
        <h2>{t('badges.title')}</h2>
        <Link to="/achievements">{t('badges.all')}</Link>
      </div>
      <p>
        {t('badges.earnedCount', {
          value: data.badges.filter(({ earnedOn }) => earnedOn).length,
          total: data.badges.length,
        })}
      </p>
      {next.length > 0 && <NextBadges badges={next} />}
    </GlassCard>
  )
}

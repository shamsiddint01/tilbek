import { useQuery } from '@tanstack/react-query'
import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { GlassCard } from '../../components/ui/GlassCard'
import { Check } from 'lucide-react'
import { DailyGoal } from './DailyGoal'
import { useDailyGoal } from './daily-goal'
import { Flame } from './Flame'
import { formatLongDate, formatWeekday, parseDay } from '../../lib/calendar'
import { getActivity } from '../../services/progress'

/** The streak and the answers of this week, Monday to Sunday. */
export function ThisWeek() {
  const { i18n, t } = useTranslation()
  const locale = i18n.resolvedLanguage
  const { goal } = useDailyGoal()
  const { data } = useQuery({
    queryKey: ['learning-activity'],
    queryFn: ({ signal }) => getActivity(signal),
  })
  // The statistics page explains errors; here the page is complete without it.
  if (!data || data.days.length === 0) return null

  // The list starts on a Monday, so this week begins at a multiple of seven.
  const days = data.days.slice(Math.floor((data.days.length - 1) / 7) * 7)
  const most = Math.max(1, ...days.map(({ reviews }) => reviews))
  const monday = parseDay(days[0].date)

  return (
    <GlassCard className="home-section home-week">
      <div className="home-section__head">
        <h2>{t('atlas.week')}</h2>
        <Link to="/statistics">{t('dashboard.openStatistics')}</Link>
      </div>
      <p>
        {data.currentStreak > 0 && <Flame />}
        {t('activity.streak')}: <strong>{t('activity.days', { count: data.currentStreak })}</strong>
      </p>
      <ol className="home-week__days">
        {Array.from({ length: 7 }, (_, index) => {
          const date = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + index)
          const day = days.at(index)
          const reviews = day?.reviews ?? 0
          const reached = reviews >= goal
          return (
            <li
              aria-current={index === days.length - 1 ? 'date' : undefined}
              aria-label={`${formatLongDate(date, locale)}: ${t('activity.dayReviews', { count: reviews })}${reached ? `. ${t('habit.goalMet')}` : ''}`}
              key={index}
            >
              <b>{reviews > 0 ? reviews : ''}</b>
              <i className={reached ? 'is-reached' : undefined} style={{ '--index': index, '--share': reviews / most } as CSSProperties}>
                {reached && <Check aria-hidden="true" size={18} strokeWidth={3} />}
              </i>
              <span>{formatWeekday(date, locale)}</span>
            </li>
          )
        })}
      </ol>
      <DailyGoal done={days.at(-1)?.reviews ?? 0} />
    </GlassCard>
  )
}

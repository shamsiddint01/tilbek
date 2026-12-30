import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ErrorState } from '../../components/ui/ErrorState'
import { GlassCard } from '../../components/ui/GlassCard'
import { Loading } from '../../components/ui/Loading'
import { formatLongDate, formatShortDate, parseDay } from '../../lib/calendar'
import { getAuthSession } from '../../services/auth-session'
import { getActivity } from '../../services/progress'
import type { ActivityDay, ActivityResponse } from '../../services/progress'
import { Badges } from '../progress/Badges'
import { useReviews } from '../reviews/use-reviews'
import { errorText } from '../../lib/error-text'

const required = [
  'learning-progress:get-all',
  'word:get-all',
  'meaning:get-all',
  'translation:get-all',
]

/** The streak, this week against last week, and five weeks of answers by day. */
export function ActivityOverview() {
  const { t } = useTranslation()
  const permissions = getAuthSession()?.permissions ?? []
  const allowed = required.every((permission) => permissions.includes(permission))
  const activity = useQuery({
    queryKey: ['learning-activity'],
    queryFn: ({ signal }) => getActivity(signal),
    enabled: allowed,
  })

  if (!allowed) return null
  if (activity.isPending) {
    return (
      <GlassCard className="activity-card">
        <Loading label={t('common.loading')} />
      </GlassCard>
    )
  }
  if (activity.isError) {
    return (
      <GlassCard className="activity-card">
        <ErrorState
          description={errorText(activity.error)}
          onRetry={() => void activity.refetch()}
          title={t('common.loadError')}
        />
      </GlassCard>
    )
  }

  return (
    <>
      <GlassCard className="activity-card">
        <Summary activity={activity.data} />
        {activity.data.longestStreak > 0 && <DailyChart days={activity.data.days} />}
      </GlassCard>
      {activity.data.longestStreak > 0 && <Badges badges={activity.data.badges} />}
      {activity.data.forgotten.length > 0 && (
        <Forgotten words={activity.data.forgotten} />
      )}
    </>
  )
}

function Summary({ activity }: { activity: ActivityResponse }) {
  const { t } = useTranslation()
  const dueCount = useReviews().data?.dueCount ?? 0
  const { currentStreak, days, longestStreak } = activity
  const doneToday = days.at(-1)?.state === 'reviewed'

  if (longestStreak === 0) {
    return (
      <div className="activity-start">
        <h2>{t('activity.begin')}</h2>
        <p>{t(dueCount > 0 ? 'activity.startToday' : 'activity.addWords')}</p>
        {dueCount > 0 ? (
          <Link className="button button--secondary" to="/reviews">{t('review.start')}</Link>
        ) : (
          <Link className="button button--secondary" to="/dictionary">{t('review.openDictionary')}</Link>
        )}
      </div>
    )
  }

  // The list starts on a Monday, so this week begins at a multiple of seven.
  // Last week is cut at the same weekday to compare equal stretches.
  const monday = Math.floor((days.length - 1) / 7) * 7
  const thisWeek = totals(days.slice(monday))
  const lastWeek = totals(days.slice(monday - 7, days.length - 7))
  const all = totals(days)
  const difference = thisWeek.reviews - lastWeek.reviews

  return (
    <div className="activity-summary">
      <div>
        <h2>{t('activity.streak')}</h2>
        <strong>{t('activity.days', { count: currentStreak })}</strong>
        <p>{t('activity.longest', { days: t('activity.days', { count: longestStreak }) })}</p>
      </div>
      <div>
        <h2>{t('activity.thisWeek')}</h2>
        <strong>{thisWeek.reviews}</strong>
        <p>
          {difference === 0
            ? t('activity.sameAsLastWeek')
            : t(difference > 0 ? 'activity.moreThanLastWeek' : 'activity.fewerThanLastWeek', {
                count: Math.abs(difference),
              })}
        </p>
      </div>
      <div>
        <h2>{t('activity.remembered')}</h2>
        <strong>{all.reviews > 0 ? `${Math.round((all.correct / all.reviews) * 100)}%` : '–'}</strong>
        <p>{t('activity.ofAnswers', { count: all.reviews })}</p>
      </div>
      <div className="activity-today">
        <p>
          {doneToday
            ? t('activity.doneToday')
            : dueCount > 0
              ? t(currentStreak > 0 ? 'activity.keepGoing' : 'activity.startToday')
              : t('activity.nothingDue')}
        </p>
        {dueCount > 0 && !doneToday && (
          <Link className="button button--secondary" to="/reviews">{t('review.start')}</Link>
        )}
      </div>
    </div>
  )
}

function totals(days: ActivityDay[]) {
  return days.reduce(
    (sum, day) => ({ reviews: sum.reviews + day.reviews, correct: sum.correct + day.correct }),
    { reviews: 0, correct: 0 },
  )
}

/** A round top for the axis with a whole number in the middle. */
function axisTop(most: number): number {
  const steps = [4, 6, 8, 10, 12, 16, 20, 30, 40, 50, 60, 80, 100]
  return steps.find((step) => step >= most) ?? Math.ceil(most / 100) * 100
}

function DailyChart({ days }: { days: ActivityDay[] }) {
  const { i18n, t } = useTranslation()
  const [active, setActive] = useState<number | null>(null)
  const language = i18n.resolvedLanguage
  const isRtl = i18n.dir() === 'rtl'
  const top = axisTop(Math.max(...days.map((day) => day.reviews)))
  const shown = active === null ? undefined : days[active]

  const describe = (day: ActivityDay) =>
    day.state === 'reviewed'
      ? t('activity.dayReviews', { count: day.reviews })
      : t(`activity.state.${day.state}`)

  // The nearest day answers, so nobody has to hit a thin bar.
  const point = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const index = Math.floor((isRtl ? box.right - event.clientX : event.clientX - box.left) / box.width * days.length)
    setActive(Math.min(days.length - 1, Math.max(0, index)))
  }
  const move = (event: KeyboardEvent) => {
    const last = days.length - 1
    const next = {
      [isRtl ? 'ArrowRight' : 'ArrowLeft']: Math.max(0, (active ?? days.length) - 1),
      [isRtl ? 'ArrowLeft' : 'ArrowRight']: Math.min(last, (active ?? last - 1) + 1),
      Home: 0,
      End: last,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    setActive(next)
  }

  return (
    <div className="activity-chart">
      <div className="activity-chart__head">
        <h2>{t('activity.chartTitle')}</h2>
        <ul>
          <li className="activity-key activity-key--correct">{t('activity.correct')}</li>
          <li className="activity-key activity-key--wrong">{t('activity.forgottenAnswers')}</li>
        </ul>
      </div>
      <div className="activity-plot">
        <div aria-hidden="true" className="activity-axis">
          <span>{top}</span>
          <span>{top / 2}</span>
          <span>0</span>
        </div>
        <div
          aria-label={t('activity.chartHint')}
          className="activity-bars"
          onBlur={() => setActive(null)}
          onFocus={() => setActive((current) => current ?? days.length - 1)}
          onKeyDown={move}
          onPointerDown={point}
          onPointerLeave={(event) => event.pointerType === 'mouse' && setActive(null)}
          onPointerMove={point}
          role="group"
          tabIndex={0}
        >
          {days.map((day, index) => (
            <span className={index === active ? 'activity-bar activity-bar--active' : 'activity-bar'} key={day.date} style={{ '--index': index } as CSSProperties}>
              {day.reviews > day.correct && (
                <i
                  className="activity-bar__wrong"
                  style={{ height: `${((day.reviews - day.correct) / top) * 100}%` }}
                />
              )}
              {day.correct > 0 && (
                <i
                  className="activity-bar__correct"
                  style={{ height: `${(day.correct / top) * 100}%` }}
                />
              )}
            </span>
          ))}
          {shown && active !== null && (
            <div
              className="activity-tooltip"
              role="status"
              style={
                active < days.length / 2
                  ? { insetInlineStart: `${((active + 1) / days.length) * 100}%` }
                  : { insetInlineEnd: `${(1 - active / days.length) * 100}%` }
              }
            >
              <strong>{describe(shown)}</strong>
              {shown.state === 'reviewed' && (
                <>
                  <span className="activity-key activity-key--correct">
                    {t('activity.correct')}: {shown.correct}
                  </span>
                  <span className="activity-key activity-key--wrong">
                    {t('activity.forgottenAnswers')}: {shown.reviews - shown.correct}
                  </span>
                </>
              )}
              <span>{formatLongDate(parseDay(shown.date), language)}</span>
            </div>
          )}
        </div>
        <div aria-hidden="true" className="activity-weeks">
          {days.map((day, index) =>
            // A label for the last day or two would run off the edge.
            index % 7 === 0 && days.length - index > 2 ? (
              <span key={day.date} style={{ insetInlineStart: `${(index / days.length) * 100}%` }}>
                {formatShortDate(parseDay(day.date), language)}
              </span>
            ) : null,
          )}
        </div>
      </div>
      {/* A table ignores the width that hides it, so a div does the hiding. */}
      <div className="sr-only">
        <table>
          <caption>{t('activity.chartTitle')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('activity.day')}</th>
              <th scope="col">{t('activity.correct')}</th>
              <th scope="col">{t('activity.forgottenAnswers')}</th>
            </tr>
          </thead>
          <tbody>
            {days.map((day) => (
              <tr key={day.date}>
                <th scope="row">{formatLongDate(parseDay(day.date), language)}</th>
                <td>{day.correct}</td>
                <td>{day.reviews - day.correct}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Forgotten({ words }: { words: ActivityResponse['forgotten'] }) {
  const { t } = useTranslation()
  return (
    <GlassCard className="activity-forgotten">
      <h2>{t('activity.forgotten')}</h2>
      <ul>
        {words.map((item) => (
          <li key={item.wordId}>
            <Link to={`/dictionary?search=${encodeURIComponent(item.word)}`}>{item.word}</Link>
            <span>{item.translation}</span>
            <span>{t('activity.wrong', { wrong: item.wrong, count: item.reviews })}</span>
          </li>
        ))}
      </ul>
    </GlassCard>
  )
}

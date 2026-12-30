import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { GlassCard } from '../../components/ui/GlassCard'
import { cn } from '../../lib/cn'
import { formatFullDate, parseDay } from '../../lib/calendar'
import type { Badge, BadgeKind } from '../../services/progress'
import { intlLocale } from '../../i18n/locales'
import { badgePages } from './next-badges'
import './badges.css'

const kinds = {
  streak: 'activity.streak',
  words: 'badges.words',
  answers: 'badges.answers',
  game: 'badges.game',
  speaking: 'badges.speaking',
  listening: 'badges.listening',
} as const satisfies Record<BadgeKind, string>

const useNumber = () => {
  const { i18n } = useTranslation()
  // Latin digits everywhere, like the rest of the site; only the separators change.
  return (value: number) => new Intl.NumberFormat(intlLocale(i18n.language), { numberingSystem: 'latn' }).format(value)
}

function Medal({ badge }: { badge: Badge }) {
  const number = useNumber()
  return (
    <span
      aria-hidden="true"
      className={cn('medal', `medal--${badge.kind}`, badge.earnedOn !== null && 'is-earned')}
      style={{ '--share': badge.value / badge.goal } as CSSProperties}
    >
      <b>{number(badge.goal)}</b>
    </span>
  )
}

/** All badges by kind: earned ones are filled, the others show how far the learner is. */
export function Badges({ badges }: { badges: Badge[] }) {
  const { i18n, t } = useTranslation()
  const number = useNumber()
  return (
    <GlassCard className="badges">
      <div className="badges__head">
        <h2>{t('badges.all')}</h2>
        <p>{t('badges.hint')}</p>
      </div>
      {(Object.keys(kinds) as BadgeKind[]).map((kind) => (
        <section aria-labelledby={`badges-${kind}`} key={kind}>
          <h3 id={`badges-${kind}`}>
            <Link to={badgePages[kind]}>{t(kinds[kind])}</Link>
          </h3>
          <ol>
            {badges.filter((badge) => badge.kind === kind).map((badge) => (
              <li key={badge.goal}>
                <Medal badge={badge} />
                <span className="sr-only">{number(badge.goal)}: </span>
                <small>
                  {badge.earnedOn
                    ? t('badges.earned', {
                        date: formatFullDate(parseDay(badge.earnedOn).toISOString(), i18n.language),
                      })
                    : t('badges.progress', { value: number(badge.value), goal: number(badge.goal) })}
                </small>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </GlassCard>
  )
}

/** The badges that are closest, each with the page where it is earned. */
export function NextBadges({ badges }: { badges: Badge[] }) {
  const { t } = useTranslation()
  const number = useNumber()
  return (
    <ul className="next-badges">
      {badges.map((badge) => (
        <li key={badge.kind}>
          <Link to={badgePages[badge.kind]}>
            <Medal badge={badge} />
            <span>
              <strong>{t(kinds[badge.kind])}</strong>
              <small>
                {t('badges.progress', { value: number(badge.value), goal: number(badge.goal) })}
              </small>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** The badges of today, at the end of a review. */
export function NewBadges({ badges, today }: { badges: Badge[]; today: string }) {
  const { t } = useTranslation()
  // Rounds of games and practice show theirs at their own end.
  const earned = badges.filter(
    ({ earnedOn, kind }) => earnedOn === today && badgePages[kind] === '/reviews',
  )
  return earned.length > 0 && <EarnedBadges badges={earned} title={t('badges.new')} />
}

export function EarnedBadges({ badges, title }: { badges: Badge[]; title: string }) {
  const { t } = useTranslation()
  return (
    <div className="new-badges">
      <h3>{title}</h3>
      <ul>
        {badges.map((badge) => (
          <li key={`${badge.kind}-${badge.goal}`}>
            <Medal badge={badge} />
            <span className="sr-only">{badge.goal} </span>
            <span>{t(kinds[badge.kind])}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

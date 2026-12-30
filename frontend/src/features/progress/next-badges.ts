import type { Badge, BadgeKind } from '../../services/progress'

/** Where each kind is earned. */
export const badgePages: Record<BadgeKind, string> = {
  streak: '/reviews',
  words: '/reviews',
  answers: '/reviews',
  game: '/games',
  speaking: '/practice/speaking',
  listening: '/practice/listening',
}

/** The next badge of every kind, the closest one first. */
export function nextBadges(badges: Badge[]): Badge[] {
  const next = new Map<BadgeKind, Badge>()
  for (const badge of badges) {
    if (!badge.earnedOn && !next.has(badge.kind)) next.set(badge.kind, badge)
  }
  const share = ({ goal, value }: Badge) => value / goal
  return [...next.values()].sort((a, b) => share(b) - share(a) || a.goal - b.goal)
}

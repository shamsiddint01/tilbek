import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { getAuthSession } from '../../services/auth-session'
import { listReviews } from '../../services/progress'
import type { ProgressResponse } from '../../services/progress'

const required = [
  'learning-progress:get-all',
  'learning-progress:update',
  'word:get-all',
  'meaning:get-all',
  'translation:get-all',
  'example:get-all',
  'pronunciation:get-all',
]

export function canReview(): boolean {
  const permissions = getAuthSession()?.permissions ?? []
  return required.every((permission) => permissions.includes(permission))
}

/** Words due now. Shared by the review page, the menu and the dashboard. */
export function useReviews() {
  return useQuery({
    queryKey: ['reviews'],
    queryFn: ({ signal }) => listReviews(signal),
    enabled: canReview(),
  })
}

type Planned = Pick<ProgressResponse, 'nextReviewAt' | 'status'>

const isDue = ({ nextReviewAt, status }: Planned) =>
  nextReviewAt ? new Date(nextReviewAt) <= new Date() : status !== 'mastered'

/** Due words first, then by date; words without a plan last. */
export function reviewOrder(a: Planned, b: Planned): number {
  const rank = (item: Planned) =>
    isDue(item) ? 0 : item.nextReviewAt ? Date.parse(item.nextReviewAt) : Infinity
  const [first, second] = [rank(a), rank(b)]
  return first === second ? 0 : first - second
}

export function daysUntil(date: string): number {
  const midnight = (value: Date) =>
    Date.UTC(value.getFullYear(), value.getMonth(), value.getDate())
  return Math.round((midnight(new Date(date)) - midnight(new Date())) / 86_400_000)
}

/** "Tomorrow" or "In 7 days". */
export function useInDays() {
  const { t } = useTranslation()
  return (days: number) =>
    days <= 0
      ? t('review.today')
      : days === 1
        ? t('review.tomorrow')
        : t('review.inDays', { count: days })
}

export function useReviewDate() {
  const { t } = useTranslation()
  const inDays = useInDays()
  return (item: Planned) => {
    if (isDue(item)) return t('review.ready')
    return item.nextReviewAt
      ? t('review.next', { when: inDays(daysUntil(item.nextReviewAt)) })
      : t('review.notPlanned')
  }
}

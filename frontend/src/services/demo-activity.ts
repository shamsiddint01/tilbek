import { activityStart, isoDate, summarizeActivity } from '../../../src/features/learning/activity'
import type { ReviewedWord } from '../../../src/features/learning/activity'
import { badgeGoals, listBadges } from '../../../src/features/learning/badges'
import type { RoundActivity, RoundDay } from '../../../src/features/learning/badges'
import { nextInterval } from '../../../src/features/learning/review-intervals'

function today(): number {
  const now = new Date()
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000
}

/** A learner who started 30 days ago and skipped two days. */
function sampleHistory(): ReviewedWord[] {
  const skipped = [24, 11]
  const plan = new Map<number, { step: number; due: number }>()
  const history: ReviewedWord[] = []
  for (let ago = 30; ago > 0; ago -= 1) {
    if (skipped.includes(ago)) continue
    const day = today() - ago
    if (ago % 4 !== 1 && plan.size < 24) plan.set(plan.size + 1, { step: 0, due: day })
    for (const [wordId, { due, step }] of plan) {
      if (due > day) continue
      const isCorrect = (wordId * 7 + ago * 3) % 5 !== 0
      const next = nextInterval(step, isCorrect)
      history.push({ day, wordId, reviewStep: step, isCorrect })
      plan.set(wordId, { step: next.reviewStep, due: day + next.days })
    }
  }
  return history
}

const histories = new Map<number, ReviewedWord[]>()

function historyOf(userId: number): ReviewedWord[] {
  const history = histories.get(userId) ?? (userId === 1 ? sampleHistory() : [])
  histories.set(userId, history)
  return history
}

export function addDemoReview(
  userId: number,
  review: Omit<ReviewedWord, 'day'>,
): void {
  historyOf(userId).push({ ...review, day: today() })
}

const rounds = new Map<number, RoundDay[]>()

export function addDemoRound(userId: number, activity: RoundActivity) {
  const all = [...(rounds.get(userId) ?? []), { activity, day: today() }]
  rounds.set(userId, all)
  const value = all.filter((round) => round.activity === activity).length
  return { value, earned: badgeGoals[activity].find((goal) => goal === value) ?? null }
}

export function demoActivity(
  userId: number,
  tracked: ReadonlySet<number>,
  describe: (wordId: number) => { word: string; translation: string | null },
) {
  const history = historyOf(userId)
  const from = activityStart(today())
  const stopped = new Set(
    history.map((review) => review.wordId).filter((id) => !tracked.has(id)),
  )
  const { days, streakRecords, ...streaks } = summarizeActivity(history, stopped, from, today())
  const counts = new Map<number, { wrong: number; reviews: number }>()
  for (const review of history) {
    if (review.day < from) continue
    const count = counts.get(review.wordId) ?? { wrong: 0, reviews: 0 }
    count.reviews += 1
    if (!review.isCorrect) count.wrong += 1
    counts.set(review.wordId, count)
  }
  return {
    ...streaks,
    days: days.map(({ day, ...rest }) => ({ date: isoDate(day), ...rest })),
    badges: listBadges(history, streakRecords, rounds.get(userId) ?? []).map((badge) => ({
      ...badge,
      earnedOn: badge.earnedOn === null ? null : isoDate(badge.earnedOn),
    })),
    forgotten: [...counts]
      .filter(([, count]) => count.wrong > 0)
      .sort(([, a], [, b]) => b.wrong - a.wrong || a.reviews - b.reviews)
      .slice(0, 5)
      .map(([wordId, count]) => ({ wordId, ...describe(wordId), ...count })),
  }
}

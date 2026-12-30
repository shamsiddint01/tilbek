import { requestJson, requestVoid } from './http'

export type LearningStatus = 'new' | 'learning' | 'mastered'

export interface ProgressResponse {
  userId: number
  wordId: number
  status: LearningStatus
  /** Null when no review has been planned yet. */
  nextReviewAt: string | null
}

/** A row of the progress list, which also names its word. */
export interface TrackedWord extends ProgressResponse {
  word: string
}

export interface ReviewItem {
  wordId: number
  /** Days until the next review if the learner knows the word now. */
  daysIfCorrect: number
  word: string
  sourceLanguage: string
  targetLanguage: string
  partOfSpeech: string
  pronunciation: string | null
  audio: string | null
  /** One right translation among wrong ones. */
  choices: string[]
  meanings: {
    id: number
    definition: string
    translations: string[]
    example: string | null
  }[]
}

export interface ReviewQueue {
  dueCount: number
  nextReviewAt: string | null
  items: ReviewItem[]
}

export interface ActivityDay {
  /** Such as "2026-12-25". */
  date: string
  reviews: number
  correct: number
  state: 'reviewed' | 'free' | 'missed' | 'none' | 'open'
}

export type RoundActivity = 'game' | 'speaking' | 'listening'
export type BadgeKind = 'streak' | 'words' | 'answers' | RoundActivity

export interface Badge {
  kind: BadgeKind
  goal: number
  /** Never more than the goal. */
  value: number
  /** Such as "2026-12-25", or null while it is not earned. */
  earnedOn: string | null
}

export interface LearnerSettings {
  /** Answers a day; null when never chosen. */
  dailyGoal: number | null
  /** From the level test; null when never taken. */
  level: string | null
}

export interface ActivityResponse {
  currentStreak: number
  longestStreak: number
  /** From a Monday to today, one entry per day. */
  days: ActivityDay[]
  /** Every badge, earned or not. */
  badges: Badge[]
  forgotten: {
    wordId: number
    word: string
    translation: string | null
    wrong: number
    reviews: number
  }[]
}

export interface SaveProgressRequest {
  wordId: number
}

export function listProgress(signal?: AbortSignal): Promise<TrackedWord[]> {
  return requestJson('/v1/learning/progress', { signal })
}

export function getProgressByWordId(
  wordId: number,
  signal?: AbortSignal,
): Promise<ProgressResponse> {
  return requestJson(`/v1/learning/progress/${wordId}`, { signal })
}

export function saveProgress(
  payload: SaveProgressRequest,
): Promise<ProgressResponse> {
  return requestJson('/v1/learning/progress', {
    method: 'POST',
    body: payload,
  })
}

export function listReviews(signal?: AbortSignal): Promise<ReviewQueue> {
  return requestJson('/v1/learning/reviews', { signal })
}

export function getActivity(signal?: AbortSignal): Promise<ActivityResponse> {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
  return requestJson(
    `/v1/learning/activity?timeZone=${encodeURIComponent(timeZone)}`,
    { signal },
  )
}

/** The server checks the translation. Only the first attempt counts. */
export function answerReview(
  wordId: number,
  answer: string,
): Promise<ProgressResponse & { isCorrect: boolean }> {
  return requestJson('/v1/learning/reviews', {
    method: 'POST',
    body: {
      wordId,
      answer,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
  })
}

/** Counts a finished round. `earned` is the goal of the badge that this round earned. */
export function finishRound(
  activity: RoundActivity,
): Promise<{ value: number; earned: number | null }> {
  return requestJson('/v1/learning/rounds', { method: 'POST', body: { activity } })
}

export function getLearnerSettings(signal?: AbortSignal): Promise<LearnerSettings> {
  return requestJson('/v1/learning/settings', { signal })
}

/** Changes only what is given. */
export function saveLearnerSettings(changes: {
  dailyGoal?: number
  level?: string
}): Promise<LearnerSettings> {
  return requestJson('/v1/learning/settings', { method: 'PATCH', body: changes })
}

export function deleteProgress(wordId: number): Promise<void> {
  return requestVoid(`/v1/learning/progress/${wordId}`, {
    method: 'DELETE',
  })
}

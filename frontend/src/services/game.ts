import { requestJson } from './http'

export interface NinjaLeaderboardEntry {
  id: number
  username: string
  completedJumps: number
  score: number
  createdAt: string
}

export function listNinjaLeaderboard(
  signal?: AbortSignal,
): Promise<NinjaLeaderboardEntry[]> {
  return requestJson<NinjaLeaderboardEntry[]>('/v1/game/leaderboard', { signal })
}

export function recordNinjaGameScore(
  completedJumps: number,
): Promise<NinjaLeaderboardEntry> {
  return requestJson<NinjaLeaderboardEntry>('/v1/game/leaderboard', {
    method: 'POST',
    body: { completedJumps },
  })
}

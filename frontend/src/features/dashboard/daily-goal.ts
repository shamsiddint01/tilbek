import { useState } from 'react'
import { getAuthSession } from '../../services/auth-session'

export const goalOptions = [5, 10, 20, 30]

const storageKey = () => `blackpearl.daily-goal.${getAuthSession()?.username ?? ''}`

function readGoal() {
  try {
    const goal = Number(window.localStorage.getItem(storageKey()))
    return goalOptions.includes(goal) ? goal : goalOptions[0]
  } catch {
    return goalOptions[0]
  }
}

/** Answers a day. Kept in this browser, separately for each account. */
export function useDailyGoal() {
  const [goal, setGoal] = useState(readGoal)
  return [
    goal,
    (next: number) => {
      setGoal(next)
      try {
        window.localStorage.setItem(storageKey(), String(next))
      } catch {
        // Storage can be unavailable; the goal then lasts until reload.
      }
    },
  ] as const
}

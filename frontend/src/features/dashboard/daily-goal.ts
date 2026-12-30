import { useMutation, useQueryClient } from '@tanstack/react-query'
import { getAuthSession } from '../../services/auth-session'
import { saveLearnerSettings } from '../../services/progress'
import type { LearnerSettings } from '../../services/progress'
import { useLearnerSettings } from './learner-settings'
import { errorText } from '../../lib/error-text'

export const goalOptions = [5, 10, 20, 30]

/** Goals were once kept in the browser. One chosen there counts until it is saved in the account. */
function browserGoal() {
  try {
    const key = `blackpearl.daily-goal.${getAuthSession()?.username ?? ''}`
    const goal = Number(window.localStorage.getItem(key))
    return goalOptions.includes(goal) ? goal : undefined
  } catch {
    return undefined
  }
}

/** Answers a day, saved in the learner's account. */
export function useDailyGoal() {
  const queryClient = useQueryClient()
  const { data } = useLearnerSettings()
  const { error, mutate } = useMutation({
    mutationFn: (dailyGoal: number) => saveLearnerSettings({ dailyGoal }),
    onSuccess: (settings) =>
      queryClient.setQueryData<LearnerSettings>(['learner-settings'], settings),
  })
  return {
    goal: data?.dailyGoal ?? browserGoal() ?? goalOptions[0],
    setGoal: mutate,
    error: error ? errorText(error) : undefined,
  }
}

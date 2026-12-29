import { useQuery } from '@tanstack/react-query'
import { getAuthSession } from '../../services/auth-session'
import { getLearnerSettings } from '../../services/progress'

/** The learner's own daily goal and level. */
export function useLearnerSettings() {
  return useQuery({
    queryKey: ['learner-settings'],
    queryFn: ({ signal }) => getLearnerSettings(signal),
    enabled: getAuthSession()?.permissions.includes('learning-progress:get-all') ?? false,
    staleTime: 60_000,
  })
}

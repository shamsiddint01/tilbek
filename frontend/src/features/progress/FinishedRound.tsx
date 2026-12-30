import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { getAuthSession } from '../../services/auth-session'
import { finishRound } from '../../services/progress'
import type { RoundActivity } from '../../services/progress'
import { EarnedBadges } from './Badges'

/**
 * Put it on the end screen of a round: the round counts once for the achievements,
 * and an achievement that it earned appears here. Words keep their status.
 */
export function FinishedRound({ activity }: { activity: RoundActivity }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const canSave = getAuthSession()?.permissions.includes('learning-progress:update') ?? false
  const { data, mutate } = useMutation({
    mutationFn: () => finishRound(activity),
    // The free server may be waking up. The server counts a repeated request once.
    retry: 2,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['learning-activity'] }),
  })
  useEffect(() => {
    if (canSave) mutate()
  }, [canSave, mutate])

  return (
    <div role="status">
      {data?.earned != null && (
        <EarnedBadges
          badges={[{ kind: activity, goal: data.earned, value: data.earned, earnedOn: '' }]}
          title={t('badges.newNow')}
        />
      )}
    </div>
  )
}

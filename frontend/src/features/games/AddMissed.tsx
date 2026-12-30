import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Button } from '../../components/ui/Button'
import { getAuthSession } from '../../services/auth-session'
import { saveProgress } from '../../services/progress'
import { errorText } from '../../lib/error-text'

/** Sends a game's missed words to the daily review. */
export function AddMissed({ wordIds }: { wordIds: number[] }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const add = useMutation({
    // Without a status the server leaves words the learner already has as they are.
    mutationFn: () => Promise.all(wordIds.map((wordId) => saveProgress({ wordId }))),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['reviews'] })
      void queryClient.invalidateQueries({ queryKey: ['learning-progress'] })
      void queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] })
    },
  })
  const canAdd = getAuthSession()?.permissions.includes('learning-progress:create') ?? false
  if (!canAdd || wordIds.length === 0) return null
  if (add.isSuccess) return <p role="status">{t('habit.missedAdded')}</p>
  return (
    <>
      <Button loading={add.isPending} onClick={() => add.mutate()} type="button" variant="secondary">
        {t('habit.addMissed', { count: wordIds.length })}
      </Button>
      {add.isError && <p role="alert">{errorText(add.error)}</p>}
    </>
  )
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../components/ui/Button'
import { Select } from '../../components/ui/Select'
import { listProgress, saveProgress } from '../../services/progress'
import { useReviewDate } from '../reviews/use-reviews'
import { addWordListItem, listWordLists } from '../../services/vocabulary'
import { errorText } from '../../lib/error-text'

interface WordActionsProps {
  permissions: readonly string[]
  wordId: number
}

/**
 * The learning status, "add to my words" and "add to list". Only answers in the
 * daily review change the status. Render with `key={wordId}`.
 */
export function WordActions({ permissions, wordId }: WordActionsProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const reviewDate = useReviewDate()
  const [listId, setListId] = useState('')
  const canReadProgress = permissions.includes('learning-progress:get-all')
  const canAddToList =
    permissions.includes('word-list:get-all') &&
    permissions.includes('word-list-item:create')

  const progressQuery = useQuery({
    queryKey: ['learning-progress'],
    queryFn: ({ signal }) => listProgress(signal),
    enabled: canReadProgress,
  })
  const listsQuery = useQuery({
    queryKey: ['word-lists'],
    queryFn: ({ signal }) => listWordLists(undefined, signal),
    enabled: canAddToList,
  })
  const current = progressQuery.data?.find((item) => item.wordId === wordId)
  const canAdd =
    progressQuery.isSuccess && !current && permissions.includes('learning-progress:create')

  const progressMutation = useMutation({
    mutationFn: () => saveProgress({ wordId }),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['learning-progress'] }),
        queryClient.invalidateQueries({ queryKey: ['reviews'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-overview'] }),
      ]),
  })
  const listMutation = useMutation({
    mutationFn: () => addWordListItem(Number(listId), { wordId }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['word-lists'] }),
  })
  const error = progressMutation.error ?? listMutation.error

  if (!current && !canAdd && !canAddToList) return null

  return (
    <div className="entry-actions">
      {current ? (
        <p className="entry-status" role="status">
          <strong>{t(`dashboard.status.${current.status}`)}</strong>
          <span>{reviewDate(current)}</span>
        </p>
      ) : canAdd && (
        <div className="entry-status">
          <Button
            loading={progressMutation.isPending}
            onClick={() => progressMutation.mutate()}
            type="button"
          >
            {t('habit.addWord')}
          </Button>
        </div>
      )}
      {canAddToList && (
        <div className="entry-list">
          <Select
            label={t('dictionary.addToList')}
            onChange={(event) => {
              listMutation.reset()
              setListId(event.target.value)
            }}
            options={(listsQuery.data ?? []).map((list) => ({
              value: String(list.id),
              label: list.title,
            }))}
            placeholder={t('dictionary.chooseList')}
            value={listId}
          />
          <Button
            disabled={!listId}
            loading={listMutation.isPending}
            onClick={() => listMutation.mutate()}
            type="button"
            variant="secondary"
          >
            {t('dictionary.saveToList')}
          </Button>
        </div>
      )}
      {error && (
        <p className="inline-error" role="alert">
          {errorText(error)}
        </p>
      )}
      {listMutation.isSuccess && (
        <p className="inline-success" role="status">
          <Check aria-hidden="true" size={15} /> {t('dictionary.listSaved')}
        </p>
      )}
    </div>
  )
}

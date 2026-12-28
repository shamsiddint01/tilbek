import { useTranslation } from 'react-i18next'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { ApiError } from '../../services/http'
import { wordsApi } from '../../services/words'
import { useErrorMessage } from '../admin-utils'
import { useWordChange } from './word-utils'

interface DeleteWordDialogProps {
  word: { id: number; value: string } | null
  onClose: () => void
  onDeleted: () => void
}

export function DeleteWordDialog({ onClose, onDeleted, word }: DeleteWordDialogProps) {
  const { t } = useTranslation()
  const errorMessage = useErrorMessage()
  const removal = useWordChange()
  const close = () => {
    removal.reset()
    onClose()
  }
  const { error } = removal
  return (
    <ConfirmDialog
      cancelLabel={t('common.cancel')}
      confirmLabel={t('sa.actionsUi.delete')}
      description={t('words.deleteWordBody', { name: word?.value })}
      error={
        error
          ? error instanceof ApiError && error.status === 409
            ? t('words.wordInUse')
            : errorMessage(error)
          : undefined
      }
      loading={removal.isPending}
      onCancel={close}
      onConfirm={() => {
        if (!word) return
        removal.mutate(
          async () => {
            await wordsApi.remove('words', word.id)
            // Leave the word's page before its data is refreshed.
            onDeleted()
          },
          { onSuccess: close },
        )
      }}
      open={word !== null}
      title={t('words.deleteWord')}
    />
  )
}

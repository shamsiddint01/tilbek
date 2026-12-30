import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../components/ui/Button'
import { useErrorMessage } from '../admin-utils'
import { InlineForm } from './InlineForm'
import type { FieldSpec, Values } from './InlineForm'

export interface ListItem {
  key: string
  content: ReactNode
  note?: ReactNode
  /** Name of the item in button labels. */
  name: string
  values?: Values
  onSave?: (values: Values) => Promise<unknown>
  onDelete?: () => Promise<unknown>
}

interface ItemListProps {
  /** `h2` where the list stands on its own card. */
  heading?: 'h2' | 'h3'
  title: string
  items: ListItem[]
  fields?: FieldSpec[]
  addLabel: string
  onAdd?: (values: Values) => Promise<unknown>
  /** Replaces the standard add form. */
  renderAdd?: (close: () => void) => ReactNode
}

/** One section of a word: its items, each editable in place, and a way to add more. */
export function ItemList({ addLabel, fields = [], heading: Heading = 'h3', items, onAdd, renderAdd, title }: ItemListProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState<string | null>(null)
  const close = () => setOpen(null)
  const canAdd = Boolean(onAdd ?? renderAdd)

  return (
    <section className="wd-section">
      <Heading>{title}</Heading>
      {items.length > 0 && (
        <ul className="wd-items">
          {items.map((item) => (
            <li key={item.key}>
              {open === `edit:${item.key}` && item.onSave ? (
                <InlineForm
                  fields={fields}
                  initial={item.values}
                  onClose={close}
                  onSubmit={item.onSave}
                  submitLabel={t('sa.actionsUi.save')}
                />
              ) : open === `delete:${item.key}` && item.onDelete ? (
                <ConfirmDelete name={item.name} onClose={close} onDelete={item.onDelete} />
              ) : (
                <div className="wd-item">
                  <span className="wd-item__text">
                    {item.content}
                    {item.note && <small><bdi>{item.note}</bdi></small>}
                  </span>
                  <span className="sa-row-actions">
                    {item.onSave && (
                      <Button
                        aria-label={t('words.editItem', { name: item.name })}
                        className="icon-button"
                        onClick={() => setOpen(`edit:${item.key}`)}
                        title={t('sa.actionsUi.edit')}
                        type="button"
                        variant="ghost"
                      >
                        <Pencil aria-hidden="true" size={15} />
                      </Button>
                    )}
                    {item.onDelete && (
                      <Button
                        aria-label={t('words.deleteItem', { name: item.name })}
                        className="icon-button sa-danger-icon"
                        onClick={() => setOpen(`delete:${item.key}`)}
                        title={t('sa.actionsUi.delete')}
                        type="button"
                        variant="ghost"
                      >
                        <Trash2 aria-hidden="true" size={15} />
                      </Button>
                    )}
                  </span>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {open === 'add' && canAdd ? (
        renderAdd ? (
          renderAdd(close)
        ) : (
          <InlineForm fields={fields} onClose={close} onSubmit={onAdd!} submitLabel={t('sa.actionsUi.add')} />
        )
      ) : canAdd ? (
        <button className="wd-add" onClick={() => setOpen('add')} type="button">
          <Plus aria-hidden="true" size={15} />
          {addLabel}
        </button>
      ) : (
        items.length === 0 && <p className="sa-muted">{t('words.none')}</p>
      )}
    </section>
  )
}

function ConfirmDelete({
  name,
  onClose,
  onDelete,
}: {
  name: string
  onClose: () => void
  onDelete: () => Promise<unknown>
}) {
  const { t } = useTranslation()
  const errorMessage = useErrorMessage()
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function confirm() {
    setDeleting(true)
    try {
      await onDelete()
    } catch (failure) {
      setError(errorMessage(failure))
      setDeleting(false)
    }
  }

  return (
    <div className="wd-item wd-item--confirm" role="group">
      <span className="wd-item__text">
        {t('words.confirmDelete', { name })}
        {error && <span className="inline-error" role="alert">{error}</span>}
      </span>
      <span className="wd-form__actions">
        <Button autoFocus loading={deleting} onClick={() => void confirm()} type="button" variant="danger">
          {t('sa.actionsUi.delete')}
        </Button>
        <Button onClick={onClose} type="button" variant="ghost">{t('common.cancel')}</Button>
      </span>
    </div>
  )
}

import { useTranslation } from 'react-i18next'
import uz from '../i18n/locales/uz.json'

// The database does not keep the order of the fields.
const ORDER = Object.keys(uz.logs.field)

interface Change {
  from?: unknown
  to?: unknown
}

/** A dictionary change in plain words: old and new values, or the whole record. */
export function ContentChange({ metadata }: { metadata: Record<string, unknown> }) {
  const { t } = useTranslation()
  const text = (value: unknown, field: string): string => {
    if (Array.isArray(value)) return value.map((item) => text(item, field)).join('; ') || t('logs.empty')
    if (value === null || value === undefined || value === '') return t('logs.empty')
    if (typeof value === 'boolean') return t(value ? 'logs.yes' : 'logs.no')
    if (field === 'relationType') return t(`words.relation.${String(value)}`, { defaultValue: String(value) })
    if (/partOfSpeech/i.test(field)) return t(`words.pos.${String(value)}`, { defaultValue: String(value) })
    if (field === 'level') return String(value).toUpperCase()
    return typeof value === 'object' ? JSON.stringify(value) : String(value)
  }
  const changes = metadata.changes as Record<string, Change> | undefined

  return (
    <dl className="sa-change">
      {Object.entries(changes ?? metadata).sort(([a], [b]) => ORDER.indexOf(a) - ORDER.indexOf(b)).map(([field, value]) => (
        <div key={field}>
          <dt>{t(`logs.field.${field}`, { defaultValue: field })}</dt>
          {changes ? (
            <dd>
              <del>{text((value as Change).from, field)}</del> <ins>{text((value as Change).to, field)}</ins>
            </dd>
          ) : (
            <dd>{text(value, field)}</dd>
          )}
        </div>
      ))}
    </dl>
  )
}

import { useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'
import type { SelectOption } from '../../components/ui/Select'
import { useErrorMessage } from '../admin-utils'

export type Values = Record<string, string>

export interface FieldSpec {
  key: string
  label: string
  required?: boolean
  maxLength?: number
  options?: SelectOption[]
  /** Language of the text, for spelling and screen readers. */
  lang?: string
}

interface InlineFormProps {
  fields: FieldSpec[]
  initial?: Values
  submitLabel: string
  onSubmit: (values: Values) => Promise<unknown>
  onClose: () => void
}

/** A small form that opens in place. Enter saves and Escape closes it. */
export function InlineForm({ fields, initial, onClose, onSubmit, submitLabel }: InlineFormProps) {
  const { t } = useTranslation()
  const errorMessage = useErrorMessage()
  const [values, setValues] = useState<Values>(() =>
    Object.fromEntries(fields.map(({ key, options, required }) => [
      key,
      initial?.[key] ?? (required && options ? (options[0]?.value ?? '') : ''),
    ])),
  )
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const trimmed = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value.trim()]))
    if (fields.some((field) => field.required && !trimmed[field.key])) {
      setError(t('words.required'))
      return
    }
    setSaving(true)
    setError(null)
    try {
      await onSubmit(trimmed)
      onClose()
    } catch (failure) {
      setError(errorMessage(failure))
      setSaving(false)
    }
  }

  const set = (key: string, value: string) => setValues((current) => ({ ...current, [key]: value }))

  return (
    <form
      className="sa-form wd-form"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
      }}
      onSubmit={(event) => void submit(event)}
    >
      <div className="wd-form__fields">
        {fields.map((field, index) =>
          field.options ? (
            <Select
              key={field.key}
              label={field.label}
              onChange={(event) => set(field.key, event.target.value)}
              options={field.options}
              value={values[field.key]}
            />
          ) : (
            <Input
              autoComplete="off"
              autoFocus={index === 0}
              key={field.key}
              label={field.label}
              lang={field.lang}
              maxLength={field.maxLength}
              onChange={(event) => set(field.key, event.target.value)}
              required={field.required}
              value={values[field.key]}
            />
          ),
        )}
      </div>
      {error && <p className="inline-error" role="alert">{error}</p>}
      <div className="wd-form__actions">
        <Button loading={saving} type="submit">{submitLabel}</Button>
        <Button onClick={onClose} type="button" variant="ghost">{t('common.cancel')}</Button>
      </div>
    </form>
  )
}

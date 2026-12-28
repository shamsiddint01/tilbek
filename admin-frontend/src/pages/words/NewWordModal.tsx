import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Modal } from '../../components/ui/Modal'
import { Select } from '../../components/ui/Select'
import { useToast } from '../../components/ui/toast-context'
import { CEFR_LEVELS, wordsApi } from '../../services/words'
import { useDebounced, useErrorMessage } from '../admin-utils'
import { useWordLabels, useWordOptions } from './word-utils'

interface NewWordProps {
  dictionaryId?: number
  onClose: () => void
}

export function NewWordModal({ open, ...props }: NewWordProps & { open: boolean }) {
  const { t } = useTranslation()
  return (
    <Modal onClose={props.onClose} open={open} title={t('words.newWord')}>
      {open && <NewWordForm {...props} />}
    </Modal>
  )
}

/** The least a useful entry needs. The rest is added on the word's own page. */
function NewWordForm({ dictionaryId, onClose }: NewWordProps) {
  const { t } = useTranslation()
  const labels = useWordLabels()
  const toast = useToast()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const { dictionaries, partsOfSpeech } = useWordOptions()
  const [form, setForm] = useState({
    value: '', dictionaryId: dictionaryId ? String(dictionaryId) : '', partOfSpeechId: '',
    translation: '', definition: '', cefrLevel: '',
  })
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const set = (key: keyof typeof form, value: string) => setForm((current) => ({ ...current, [key]: value }))

  const dictionary = dictionaries.find((item) => String(item.id) === form.dictionaryId)
  const languageParts = partsOfSpeech.filter((item) => item.languageId === dictionary?.sourceLanguageId)
  const value = useDebounced(form.value.trim(), 250)
  const existing = useQuery({
    queryKey: ['words', 'search', { search: value, pageSize: 5 }],
    queryFn: ({ signal }) => wordsApi.search({ search: value, pageSize: 5 }, signal),
    enabled: value !== '',
  })
  // Exact matches come first. The same spelling can be a valid second entry.
  const same = existing.data?.items.filter((item) => item.value.toLowerCase() === value.toLowerCase()) ?? []

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError(null)
    let wordId: number
    try {
      const word = await wordsApi.create('words', {
        value: form.value.trim(),
        dictionaryId: Number(form.dictionaryId),
        partOfSpeechId: Number(form.partOfSpeechId),
      })
      wordId = word.id
    } catch (failure) {
      setError(errorMessage(failure))
      setSaving(false)
      return
    }
    try {
      const meaning = await wordsApi.create('meanings', {
        wordId,
        value: form.definition.trim(),
        cefrLevel: form.cefrLevel || null,
      })
      await wordsApi.create('translations', {
        wordId,
        dictionaryId: Number(form.dictionaryId),
        meaningId: meaning.id,
        value: form.translation.trim(),
      })
      toast.success(t('words.created', { name: form.value.trim() }))
    } catch (failure) {
      // The word exists now, so its page is the place to finish it.
      toast.error(`${t('words.createdPartly')} ${errorMessage(failure)}`)
    }
    void queryClient.invalidateQueries({ queryKey: ['words'] })
    navigate(`/words/${wordId}`)
  }

  return (
    <form className="modal-form sa-form" onSubmit={(event) => void submit(event)}>
      <Input
        autoComplete="off"
        autoFocus
        label={t('words.word')}
        maxLength={128}
        onChange={(event) => set('value', event.target.value)}
        required
        value={form.value}
      />
      {same.length > 0 && (
        <p className="sa-notice">
          {t('words.alreadyExists')}{' '}
          {same.map((item) => (
            <Link className="sa-link wd-exists" key={item.id} to={`/words/${item.id}`}>
              {item.value} ({labels.partOfSpeech(item.partOfSpeech.title)},{' '}
              {dictionaries.find((entry) => entry.id === item.dictionaryId)?.title})
            </Link>
          ))}
        </p>
      )}
      <div className="sa-form__grid">
        <Select
          label={t('words.dictionary')}
          onChange={(event) => setForm((current) => ({ ...current, dictionaryId: event.target.value, partOfSpeechId: '' }))}
          options={dictionaries.map((item) => ({ value: String(item.id), label: item.title }))}
          placeholder={t('words.choose')}
          required
          value={form.dictionaryId}
        />
        <Select
          disabled={!dictionary}
          label={t('words.partOfSpeech')}
          onChange={(event) => set('partOfSpeechId', event.target.value)}
          options={languageParts.map((item) => ({ value: String(item.id), label: labels.partOfSpeech(item.title) }))}
          placeholder={t('words.choose')}
          required
          value={form.partOfSpeechId}
        />
        <Input
          autoComplete="off"
          label={t('words.translation')}
          maxLength={512}
          onChange={(event) => set('translation', event.target.value)}
          required
          value={form.translation}
        />
        <Select
          label={t('words.level')}
          onChange={(event) => set('cefrLevel', event.target.value)}
          options={[
            { value: '', label: t('words.noLevel') },
            ...CEFR_LEVELS.map((level) => ({ value: level, label: level.toUpperCase() })),
          ]}
          value={form.cefrLevel}
        />
      </div>
      <Input
        autoComplete="off"
        label={t('words.definition')}
        onChange={(event) => set('definition', event.target.value)}
        required
        value={form.definition}
      />
      {error && <p className="inline-error" role="alert">{error}</p>}
      <div className="modal-form__actions">
        <Button onClick={onClose} type="button" variant="ghost">{t('common.cancel')}</Button>
        <Button loading={saving} type="submit">{t('words.createWord')}</Button>
      </div>
    </form>
  )
}

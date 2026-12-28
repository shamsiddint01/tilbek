import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Select } from '../../components/ui/Select'
import { wordsApi } from '../../services/words'
import type { WordDetails, WordRow } from '../../services/words'
import { useAdminAccess, useDebounced, useErrorMessage } from '../admin-utils'
import { RELATION_TYPES, useWordLabels } from './word-utils'

interface RelationFormProps {
  word: WordDetails
  meaningId: number
  save: (change: () => Promise<unknown>) => Promise<unknown>
  onClose: () => void
}

/** Finds another word in the same dictionary and links one of its meanings. */
export function RelationForm({ meaningId, onClose, save, word }: RelationFormProps) {
  const { t } = useTranslation()
  const labels = useWordLabels()
  const errorMessage = useErrorMessage()
  const { can } = useAdminAccess()
  const [text, setText] = useState('')
  const [target, setTarget] = useState<WordRow | null>(null)
  const [targetMeaning, setTargetMeaning] = useState('')
  const [type, setType] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const search = useDebounced(text.trim(), 200)

  const matches = useQuery({
    queryKey: ['words', 'search', { search, dictionaryId: word.dictionaryId, pageSize: 6 }],
    queryFn: ({ signal }) => wordsApi.search({ search, dictionaryId: word.dictionaryId, pageSize: 6 }, signal),
    enabled: search !== '' && !target,
  })
  const details = useQuery({
    queryKey: ['words', 'details', target?.id],
    queryFn: ({ signal }) => wordsApi.details(target!.id, signal),
    enabled: target !== null,
  })
  const rules = useQuery({
    queryKey: ['words-ref', 'relation-rules'],
    queryFn: ({ signal }) => wordsApi.relationRules(signal),
  })

  // The database accepts a relation only if a rule allows it for this pair.
  const allowed = new Set(
    (rules.data ?? [])
      .filter(
        (rule) =>
          rule.languageId === word.dictionary.sourceLanguageId &&
          rule.sourcePartOfSpeechId === word.partOfSpeechId &&
          rule.targetPartOfSpeechId === target?.partOfSpeech.id,
      )
      .map((rule) => rule.relationType),
  )
  const types = RELATION_TYPES.filter((item) => allowed.has(item) || can('relation-rule:create'))
  const selectedType = type || types.find((item) => allowed.has(item)) || types[0] || ''
  const meanings = (details.data?.meanings ?? []).filter((item) => item.id !== meaningId)
  const selectedMeaning = Number(targetMeaning) || meanings[0]?.id
  const needsRule = selectedType !== '' && rules.isSuccess && !allowed.has(selectedType)
  const pair = {
    source: labels.partOfSpeech(word.partOfSpeech.title),
    target: target ? labels.partOfSpeech(target.partOfSpeech.title) : '',
  }

  async function submit() {
    if (!target || !selectedMeaning || !selectedType) return
    setSaving(true)
    setError(null)
    try {
      await save(async () => {
        if (needsRule) {
          await wordsApi.create('relation-rules', {
            languageId: word.dictionary.sourceLanguageId,
            sourcePartOfSpeechId: word.partOfSpeechId,
            targetPartOfSpeechId: target.partOfSpeech.id,
            relationType: selectedType,
          })
          await rules.refetch()
        }
        await wordsApi.link(meaningId, 'relations', { targetMeaningId: selectedMeaning, relationType: selectedType })
      })
      onClose()
    } catch (failure) {
      setError(errorMessage(failure))
      setSaving(false)
    }
  }

  return (
    <form
      className="sa-form wd-form"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
      }}
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      {!target ? (
        <>
          <Input
            autoComplete="off"
            autoFocus
            label={t('words.findWord')}
            leadingIcon={<Search size={16} />}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.preventDefault()
            }}
            type="search"
            value={text}
          />
          {search !== '' && matches.isError && (
            <p className="inline-error" role="alert">{errorMessage(matches.error)}</p>
          )}
          {search !== '' && matches.data && (
            matches.data.items.length === 0 ? (
              <p className="sa-muted">{t('words.noMatch')}</p>
            ) : (
              <ul className="wd-matches">
                {matches.data.items.map((item) => (
                  <li key={item.id}>
                    <button onClick={() => setTarget(item)} type="button">
                      <strong>{item.value}</strong>
                      <span>{item.translations.map((entry) => entry.value).join(', ')}</span>
                      <small>{labels.partOfSpeech(item.partOfSpeech.title)}</small>
                    </button>
                  </li>
                ))}
              </ul>
            )
          )}
        </>
      ) : (
        <>
          <p className="wd-chosen">
            <strong>{target.value}</strong>
            <button className="sa-link" onClick={() => setTarget(null)} type="button">{t('words.changeWord')}</button>
          </p>
          {details.isError ? (
            <p className="inline-error" role="alert">{errorMessage(details.error)}</p>
          ) : details.isSuccess && meanings.length === 0 ? (
            <p className="sa-muted">{t('words.targetNoMeaning')}</p>
          ) : rules.isSuccess && types.length === 0 ? (
            <p className="sa-muted">{t('words.noRules', pair)}</p>
          ) : (
            <div className="wd-form__fields">
              <Select
                label={t('words.relationType')}
                onChange={(event) => setType(event.target.value)}
                options={types.map((item) => ({ value: item, label: labels.relation(item) }))}
                value={selectedType}
              />
              {meanings.length > 1 && (
                <Select
                  label={t('words.whichMeaning')}
                  onChange={(event) => setTargetMeaning(event.target.value)}
                  options={meanings.map((item) => ({ value: String(item.id), label: item.value }))}
                  value={String(selectedMeaning)}
                />
              )}
            </div>
          )}
          {needsRule && meanings.length > 0 && <p className="sa-muted">{t('words.newRule', pair)}</p>}
        </>
      )}
      {error && <p className="inline-error" role="alert">{error}</p>}
      <div className="wd-form__actions">
        <Button disabled={!target || !selectedMeaning || !selectedType || !rules.isSuccess} loading={saving} type="submit">
          {t('sa.actionsUi.add')}
        </Button>
        <Button onClick={onClose} type="button" variant="ghost">{t('common.cancel')}</Button>
      </div>
    </form>
  )
}

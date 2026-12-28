import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, History, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { ErrorState } from '../components/ui/ErrorState'
import { GlassCard } from '../components/ui/GlassCard'
import { Loading } from '../components/ui/Loading'
import { Atlas } from '../theme/Atlas'
import { usePageTitle } from '../hooks/usePageTitle'
import { RequirePermission } from '../layout/RequirePermission'
import { ApiError } from '../services/http'
import { wordsApi } from '../services/words'
import type { WordDetails } from '../services/words'
import { useAdminAccess, useErrorMessage } from './admin-utils'
import { DeleteWordDialog } from './words/DeleteWordDialog'
import { InlineForm } from './words/InlineForm'
import type { Values } from './words/InlineForm'
import { ItemList } from './words/ItemList'
import { MeaningCard } from './words/MeaningCard'
import { toMeaningBody, useMeaningFields, useWordChange, useWordLabels, useWordOptions } from './words/word-utils'

export function AdminWordPage() {
  return (
    <RequirePermission permission="word:get-by-id">
      <WordPage />
    </RequirePermission>
  )
}

function WordPage() {
  const { t } = useTranslation()
  const errorMessage = useErrorMessage()
  const navigate = useNavigate()
  const id = Number(useParams().id)
  const query = useQuery({
    queryKey: ['words', 'details', id],
    queryFn: ({ signal }) => wordsApi.details(id, signal),
    enabled: Number.isInteger(id) && id > 0,
  })
  usePageTitle(query.data?.value ?? t('sa.tabs.words'))
  const missing =
    !(Number.isInteger(id) && id > 0) || (query.error instanceof ApiError && query.error.status === 404)

  return (
    <div className="sa-page">
      {/* Going back keeps the search and filters of the list. */}
      <button
        className="sa-back"
        onClick={() => {
          const { idx } = (window.history.state ?? {}) as { idx?: number }
          if (idx) navigate(-1)
          else navigate('/words')
        }}
        type="button"
      >
        <ArrowLeft aria-hidden="true" size={16} />
        {t('words.back')}
      </button>
      {query.data ? (
        <WordEditor word={query.data} />
      ) : (
        <GlassCard className="sa-card">
          {missing ? (
            <ErrorState description={t('words.notFound')} title={t('common.loadError')} />
          ) : query.isError ? (
            <ErrorState
              description={errorMessage(query.error)}
              onRetry={() => void query.refetch()}
              title={t('common.loadError')}
            />
          ) : (
            <Loading label={t('common.loading')} />
          )}
        </GlassCard>
      )}
    </div>
  )
}

function WordEditor({ word }: { word: WordDetails }) {
  const { t } = useTranslation()
  const labels = useWordLabels()
  const navigate = useNavigate()
  const { can } = useAdminAccess()
  const { partsOfSpeech } = useWordOptions()
  const save = useWordChange().mutateAsync
  const meaningFields = useMeaningFields()
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const source = word.dictionary.sourceLanguage.shortCode

  const categories = useQuery({
    queryKey: ['words-ref', 'pronunciation-categories'],
    queryFn: ({ signal }) => wordsApi.pronunciationCategories(signal),
    enabled: can('pronunciation-category:get-all'),
  })
  const categoryOptions = (categories.data ?? [])
    .filter((item) => item.languageId === word.dictionary.sourceLanguageId)
    .map((item) => ({ value: String(item.id), label: item.title }))
  const toPronunciation = (values: Values) => ({
    value: values.value,
    categoryId: Number(values.categoryId),
    audio: values.audio || null,
  })

  return (
    <>
      <GlassCard className="sa-card wd-head">
        <div className="wd-cloth">
          <Atlas repeat={160} word={word.value} />
        </div>
        {editing ? (
          <InlineForm
            fields={[
              { key: 'value', label: t('words.word'), required: true, maxLength: 128, lang: source },
              {
                key: 'partOfSpeechId',
                label: t('words.partOfSpeech'),
                required: true,
                options: partsOfSpeech
                  .filter((item) => item.languageId === word.dictionary.sourceLanguageId)
                  .map((item) => ({ value: String(item.id), label: labels.partOfSpeech(item.title) })),
              },
            ]}
            initial={{ value: word.value, partOfSpeechId: String(word.partOfSpeechId) }}
            onClose={() => setEditing(false)}
            onSubmit={async (values) => {
              try {
                await save(() =>
                  wordsApi.update('words', word.id, {
                    value: values.value,
                    partOfSpeechId: Number(values.partOfSpeechId),
                  }),
                )
              } catch (error) {
                if (error instanceof ApiError && error.status === 409) {
                  throw new Error(t('words.partOfSpeechLocked'), { cause: error })
                }
                throw error
              }
            }}
            submitLabel={t('sa.actionsUi.save')}
          />
        ) : (
          <header className="wd-word">
            <div>
              <h2 lang={source}>{word.value}</h2>
              <p className="sa-muted">
                {labels.partOfSpeech(word.partOfSpeech.title)}
                <span>{word.dictionary.title}</span>
              </p>
            </div>
            <span className="sa-row-actions">
              {can('audit-log:get-all') && (
                <Link
                  aria-label={t('logs.history')}
                  className="icon-button"
                  state={{ word: word.value }}
                  title={t('logs.history')}
                  to={`/audit-logs?targetType=word&targetId=${word.id}`}
                >
                  <History aria-hidden="true" size={17} />
                </Link>
              )}
              {can('word:update') && (
                <Button onClick={() => setEditing(true)} type="button" variant="secondary">
                  <Pencil aria-hidden="true" size={15} />
                  {t('sa.actionsUi.edit')}
                </Button>
              )}
              {can('word:delete') && (
                <Button
                  aria-label={t('words.deleteWord')}
                  className="icon-button sa-danger-icon"
                  onClick={() => setDeleting(true)}
                  title={t('words.deleteWord')}
                  type="button"
                  variant="ghost"
                >
                  <Trash2 aria-hidden="true" size={17} />
                </Button>
              )}
            </span>
          </header>
        )}
        <ItemList
          addLabel={t('words.addPronunciation')}
          fields={[
            { key: 'value', label: t('words.pronunciation'), required: true, maxLength: 128 },
            { key: 'categoryId', label: t('words.kind'), required: true, options: categoryOptions },
            { key: 'audio', label: t('words.audio'), maxLength: 256 },
          ]}
          items={word.pronunciations.map((item) => ({
            key: String(item.id),
            name: item.value,
            content: item.value,
            note: item.audio ? `${item.category.title}, ${t('words.hasAudio')}` : item.category.title,
            values: { value: item.value, categoryId: String(item.categoryId), audio: item.audio ?? '' },
            onSave:
              can('pronunciation:update') && categoryOptions.length > 0
                ? (values) => save(() => wordsApi.update('pronunciations', item.id, toPronunciation(values)))
                : undefined,
            onDelete: can('pronunciation:delete')
              ? () => save(() => wordsApi.remove('pronunciations', item.id))
              : undefined,
          }))}
          onAdd={
            can('pronunciation:create') && categoryOptions.length > 0
              ? (values) =>
                  save(() => wordsApi.create('pronunciations', { ...toPronunciation(values), wordId: word.id }))
              : undefined
          }
          title={t('words.pronunciations')}
        />
      </GlassCard>

      {word.meanings.map((meaning, index) => (
        <MeaningCard key={meaning.id} meaning={meaning} number={index + 1} word={word} />
      ))}

      {can('meaning:create') &&
        (adding ? (
          <GlassCard className="sa-card">
            <InlineForm
              fields={meaningFields}
              onClose={() => setAdding(false)}
              onSubmit={(values) =>
                save(() =>
                  wordsApi.create('meanings', {
                    ...toMeaningBody(values),
                    wordId: word.id,
                    position: Math.max(0, ...word.meanings.map((item) => item.position)) + 1,
                  }),
                )
              }
              submitLabel={t('words.addMeaning')}
            />
          </GlassCard>
        ) : (
          <Button className="wd-add-meaning" onClick={() => setAdding(true)} type="button" variant="secondary">
            <Plus aria-hidden="true" size={16} />
            {t('words.addMeaning')}
          </Button>
        ))}

      <DeleteWordDialog
        onClose={() => setDeleting(false)}
        onDeleted={() => navigate('/words', { replace: true })}
        word={deleting ? word : null}
      />
    </>
  )
}

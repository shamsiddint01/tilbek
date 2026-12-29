import { useQuery } from '@tanstack/react-query'
import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { GlassCard } from '../../components/ui/GlassCard'
import { wordsApi } from '../../services/words'
import type { NotedItem, WordDetails, WordMeaning, WordResource } from '../../services/words'
import { useAdminAccess, useErrorMessage } from '../admin-utils'
import { InlineForm } from './InlineForm'
import type { FieldSpec, Values } from './InlineForm'
import { ItemList } from './ItemList'
import type { ListItem } from './ItemList'
import { RelationForm } from './RelationForm'
import { reverseRelation, toMeaningBody, useMeaningFields, useWordChange, useWordLabels } from './word-utils'

const nextPosition = (items: { position: number }[]) => Math.max(0, ...items.map((item) => item.position)) + 1

/** One meaning with everything attached to it. Each change is saved at once. */
export function MeaningCard({ meaning, number, word }: { meaning: WordMeaning; number: number; word: WordDetails }) {
  const { t } = useTranslation()
  const labels = useWordLabels()
  const errorMessage = useErrorMessage()
  const { can } = useAdminAccess()
  const change = useWordChange()
  const removal = useWordChange()
  const meaningFields = useMeaningFields()
  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const save = change.mutateAsync
  const source = word.dictionary.sourceLanguage.shortCode
  const target = word.dictionary.targetLanguage.shortCode
  const meaningId = meaning.id

  const domains = useQuery({
    queryKey: ['words-ref', 'domains'],
    queryFn: ({ signal }) => wordsApi.domains(signal),
    enabled: can('domain:get-all'),
  })
  const grammar = useQuery({
    queryKey: ['words-ref', 'grammar'],
    queryFn: async ({ signal }) => {
      const [categories, properties, links] = await Promise.all([
        wordsApi.propertyCategories(signal),
        wordsApi.properties(signal),
        wordsApi.posPropertyCategories(signal),
      ])
      return { categories, properties, links }
    },
    enabled: ['property-category', 'property', 'pos-property-category'].every((item) => can(`${item}:get-all`)),
  })

  /** Sections whose items are a text with an optional note. */
  function noted(resource: WordResource, permission: string, items: NotedItem[], lang: string, maxLength: number, extra = {}) {
    const fields: FieldSpec[] = [
      { key: 'value', label: t('words.text'), required: true, maxLength, lang },
      { key: 'notes', label: t('words.notes') },
    ]
    const body = (values: Values) => ({ value: values.value, notes: values.notes || null })
    return {
      fields,
      items: items.map((item): ListItem => ({
        key: String(item.id),
        name: item.value,
        content: <span lang={lang}>{item.value}</span>,
        note: item.notes,
        values: { value: item.value, notes: item.notes ?? '' },
        onSave: can(`${permission}:update`) ? (values) => save(() => wordsApi.update(resource, item.id, body(values))) : undefined,
        onDelete: can(`${permission}:delete`) ? () => save(() => wordsApi.remove(resource, item.id)) : undefined,
      })),
      onAdd: can(`${permission}:create`)
        ? (values: Values) =>
            save(() => wordsApi.create(resource, { ...body(values), ...extra, meaningId, position: nextPosition(items) }))
        : undefined,
    }
  }

  const freeDomains = (domains.data ?? []).filter(
    (item) => item.languageId === word.dictionary.sourceLanguageId && !meaning.domains.some((used) => used.id === item.id),
  )
  const domainTitle = (id: number | null) => domains.data?.find((item) => item.id === id)?.title
  const newTopic = 'new'

  const usedCategories = new Set(meaning.properties.map((item) => item.categoryId))
  const propertyOptions = (grammar.data?.categories ?? [])
    .filter(
      (category) =>
        grammar.data?.links.some(
          (link) => link.partOfSpeechId === word.partOfSpeechId && link.propertyCategoryId === category.id,
        ) && !(category.isMutuallyExclusive && usedCategories.has(category.id)),
    )
    .flatMap((category) =>
      (grammar.data?.properties ?? [])
        .filter((item) => item.categoryId === category.id && !meaning.properties.some((used) => used.id === item.id))
        .map((item) => ({ value: String(item.id), label: `${category.title}: ${item.value}` })),
    )

  return (
    <GlassCard className="sa-card wd-meaning">
      <header className="wd-meaning__head">
        {editing ? (
          <InlineForm
            fields={meaningFields}
            initial={{
              value: meaning.value,
              cefrLevel: meaning.cefrLevel ?? '',
              shortValue: meaning.shortValue ?? '',
              notes: meaning.notes ?? '',
            }}
            onClose={() => setEditing(false)}
            onSubmit={(values) => save(() => wordsApi.update('meanings', meaningId, toMeaningBody(values)))}
            submitLabel={t('sa.actionsUi.save')}
          />
        ) : (
          <>
            <div className="wd-meaning__title">
              <h2>
                {word.meanings.length > 1 && <span className="wd-number">{number}</span>}
                {meaning.value}
              </h2>
              <p className="sa-muted">
                {meaning.cefrLevel ? <span className="wd-level">{meaning.cefrLevel.toUpperCase()}</span> : t('words.noLevel')}
                {meaning.notes && <span><bdi>{meaning.notes}</bdi></span>}
              </p>
            </div>
            <span className="sa-row-actions">
              {can('meaning:update') && (
                <Button
                  aria-label={t('words.editMeaning')}
                  className="icon-button"
                  onClick={() => setEditing(true)}
                  title={t('words.editMeaning')}
                  type="button"
                  variant="ghost"
                >
                  <Pencil aria-hidden="true" size={16} />
                </Button>
              )}
              {can('meaning:delete') && (
                <Button
                  aria-label={t('words.deleteMeaning')}
                  className="icon-button sa-danger-icon"
                  onClick={() => {
                    removal.reset()
                    setDeleting(true)
                  }}
                  title={t('words.deleteMeaning')}
                  type="button"
                  variant="ghost"
                >
                  <Trash2 aria-hidden="true" size={16} />
                </Button>
              )}
            </span>
          </>
        )}
      </header>

      <div className="wd-sections">
        <ItemList
          {...noted('translations', 'translation', meaning.translations, target, 512, {
            wordId: word.id,
            dictionaryId: word.dictionaryId,
          })}
          addLabel={t('words.addTranslation')}
          title={t('words.translations')}
        />
        <ItemList
          addLabel={t('words.addExample')}
          fields={[
            { key: 'value', label: t('words.sentence'), required: true, lang: source },
            { key: 'usage', label: t('words.usage'), required: true },
          ]}
          items={meaning.examples.map((item) => ({
            key: String(item.id),
            name: item.value,
            content: <span lang={source}>{item.value}</span>,
            note: item.usage,
            values: { value: item.value, usage: item.usage },
            onSave: can('example:update') ? (values) => save(() => wordsApi.update('examples', item.id, values)) : undefined,
            onDelete: can('example:delete') ? () => save(() => wordsApi.remove('examples', item.id)) : undefined,
          }))}
          onAdd={can('example:create') ? (values) => save(() => wordsApi.create('examples', { ...values, meaningId })) : undefined}
          title={t('words.examples')}
        />
        <ItemList
          {...noted('collocations', 'collocation', meaning.collocations, source, 256)}
          addLabel={t('words.addCollocation')}
          title={t('words.collocations')}
        />
        <ItemList
          {...noted('meaning-phrases', 'meaning-phrase', meaning.phrases, source, 256)}
          addLabel={t('words.addPhrase')}
          title={t('words.phrases')}
        />
        <ItemList
          addLabel={t('words.addRelation')}
          items={meaning.relations.map((item) => {
            const incoming = item.direction === 'incoming'
            const type = incoming ? reverseRelation(item.relationType) : item.relationType
            return {
              key: `${item.direction}:${item.relationType}:${item.meaningId}`,
              name: item.word,
              content: <Link className="wd-link" lang={source} to={`/words/${item.wordId}`}>{item.word}</Link>,
              note: incoming ? `${labels.relation(type)} (${t('words.savedOn', { word: item.word })})` : labels.relation(type),
              onDelete: can('meaning-relation:delete')
                ? () =>
                    save(() =>
                      incoming
                        ? wordsApi.unlink(item.meaningId, `relations/${meaningId}/${item.relationType}`)
                        : wordsApi.unlink(meaningId, `relations/${item.meaningId}/${item.relationType}`),
                    )
                : undefined,
            }
          })}
          renderAdd={
            can('meaning-relation:create') && can('relation-rule:get-all')
              ? (close) => <RelationForm meaningId={meaningId} onClose={close} save={save} word={word} />
              : undefined
          }
          title={t('words.related')}
        />
        <div className="wd-stack">
          <ItemList
            addLabel={t('words.addTopic')}
            items={meaning.domains.map((item) => ({
              key: String(item.id),
              name: item.title,
              content: item.title,
              note: domainTitle(item.parentId),
              onDelete: can('meaning-domain:delete')
                ? () => save(() => wordsApi.unlink(meaningId, `domains/${item.id}`))
                : undefined,
            }))}
            renderAdd={
              can('meaning-domain:create') && domains.isSuccess
                ? (close) => (
                    <TopicForm
                      canCreate={can('domain:create')}
                      onClose={close}
                      onSubmit={({ domainId, title }) =>
                        save(async () => {
                          let id = Number(domainId)
                          if (domainId === newTopic) {
                            const created = await wordsApi.create('domains', {
                              languageId: word.dictionary.sourceLanguageId,
                              title,
                            })
                            id = created.id
                            await domains.refetch()
                          }
                          await wordsApi.link(meaningId, 'domains', { domainId: id })
                        })
                      }
                      options={freeDomains.map((item) => {
                        const parent = domainTitle(item.parentId)
                        return { value: String(item.id), label: parent ? `${parent} / ${item.title}` : item.title }
                      })}
                    />
                  )
                : undefined
            }
            title={t('words.topics')}
          />
          <ItemList
            addLabel={t('words.addProperty')}
            fields={[{ key: 'propertyId', label: t('words.property'), required: true, options: propertyOptions }]}
            items={meaning.properties.map((item) => ({
              key: String(item.id),
              name: item.value,
              content: item.value,
              note: item.category.title,
              onDelete: can('meaning-property:delete')
                ? () => save(() => wordsApi.unlink(meaningId, `properties/${item.id}`))
                : undefined,
            }))}
            onAdd={
              can('meaning-property:create') && propertyOptions.length > 0
                ? ({ propertyId }) => save(() => wordsApi.link(meaningId, 'properties', { propertyId: Number(propertyId) }))
                : undefined
            }
            title={t('words.grammar')}
          />
        </div>
      </div>

      <ConfirmDialog
        cancelLabel={t('common.cancel')}
        confirmLabel={t('sa.actionsUi.delete')}
        description={t('words.deleteMeaningBody')}
        error={removal.isError ? errorMessage(removal.error) : undefined}
        loading={removal.isPending}
        onCancel={() => setDeleting(false)}
        onConfirm={() => removal.mutate(() => wordsApi.remove('meanings', meaningId))}
        open={deleting}
        title={t('words.deleteMeaning')}
      />
    </GlassCard>
  )
}

/** Picks a topic, or creates one when none fits. */
function TopicForm({
  canCreate,
  onClose,
  onSubmit,
  options,
}: {
  canCreate: boolean
  onClose: () => void
  onSubmit: (values: Values) => Promise<unknown>
  options: { value: string; label: string }[]
}) {
  const { t } = useTranslation()
  const [creating, setCreating] = useState(options.length === 0)
  if (creating && !canCreate) return <p className="sa-muted">{t('words.noTopics')}</p>
  return (
    <>
      <InlineForm
        fields={
          creating
            ? [{ key: 'title', label: t('words.newTopic'), required: true, maxLength: 128 }]
            : [{ key: 'domainId', label: t('words.topic'), required: true, options }]
        }
        key={String(creating)}
        onClose={onClose}
        onSubmit={(values) => onSubmit(creating ? { domainId: 'new', ...values } : values)}
        submitLabel={t('sa.actionsUi.add')}
      />
      {canCreate && options.length > 0 && (
        <button className="sa-link wd-switch" onClick={() => setCreating(!creating)} type="button">
          {creating ? t('words.chooseTopic') : t('words.newTopicLink')}
        </button>
      )}
    </>
  )
}

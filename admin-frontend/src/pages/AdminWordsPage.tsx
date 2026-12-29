import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { BookOpen, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { GlassCard } from '../components/ui/GlassCard'
import { Input } from '../components/ui/Input'
import { PageHeading } from '../components/ui/PageHeading'
import { Segmented } from '../components/ui/Segmented'
import { Select } from '../components/ui/Select'
import { SkeletonRows } from '../components/ui/Skeleton'
import { usePageTitle } from '../hooks/usePageTitle'
import { RequirePermission } from '../layout/RequirePermission'
import { CEFR_LEVELS, WORD_GAPS, wordsApi } from '../services/words'
import type { WordRow } from '../services/words'
import { Pagination } from './AdminWidgets'
import { useAdminAccess, useDebounced, useErrorMessage } from './admin-utils'
import { DeleteWordDialog } from './words/DeleteWordDialog'
import { NewWordModal } from './words/NewWordModal'
import { useWordLabels, useWordOptions } from './words/word-utils'

export function AdminWordsPage() {
  return (
    <RequirePermission permission="word:get-all">
      <WordsList />
    </RequirePermission>
  )
}

function WordsList() {
  const { t } = useTranslation()
  const labels = useWordLabels()
  const errorMessage = useErrorMessage()
  const { can } = useAdminAccess()
  const { dictionaries, partsOfSpeech } = useWordOptions()
  const [query, setQuery] = useSearchParams()
  const params = {
    search: query.get('search') ?? '',
    dictionaryId: Number(query.get('dictionaryId')) || undefined,
    partOfSpeechId: Number(query.get('partOfSpeechId')) || undefined,
    cefrLevel: query.get('cefrLevel') ?? '',
    missing: WORD_GAPS.find((gap) => gap === query.get('missing')),
    page: Math.max(1, Number(query.get('page')) || 1),
  }
  const [searchInput, setSearchInput] = useState(params.search)
  const debouncedSearch = useDebounced(searchInput)
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState<WordRow | null>(null)
  usePageTitle(t('sa.tabs.words'))

  /** Changes filters in the address. Any change but paging starts at page 1. */
  function setParams(patch: Record<string, string>) {
    const next = new URLSearchParams(query)
    next.delete('page')
    for (const [key, value] of Object.entries({ search: searchInput.trim(), ...patch })) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setQuery(next, { replace: true })
  }

  useEffect(() => {
    if (params.search !== debouncedSearch.trim()) setParams({ search: debouncedSearch.trim() })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch])

  const words = useQuery({
    queryKey: ['words', 'search', params],
    queryFn: ({ signal }) => wordsApi.search(params, signal),
    placeholderData: keepPreviousData,
  })
  const data = words.data
  const filtered = Boolean(params.search || params.dictionaryId || params.partOfSpeechId || params.cefrLevel || params.missing)

  return (
    <div className="sa-page">
      <PageHeading
        actions={can('word:create') && can('meaning:create') && can('translation:create') && (
          <Button onClick={() => setCreating(true)} type="button">
            <Plus aria-hidden="true" size={17} />
            {t('words.newWord')}
          </Button>
        )}
        title={t('sa.tabs.words')}
      >
        <p className="page-heading__description">{t('words.listSubtitle')}</p>
      </PageHeading>
      <GlassCard className="sa-card">
        <div className="sa-list-tools" role="search">
          <div className="sa-list-tools__row">
            <Segmented
              label={t('words.level')}
              onChange={(cefrLevel) => setParams({ cefrLevel })}
              options={[
                { value: '', label: t('words.allLevels') },
                ...CEFR_LEVELS.map((level) => ({ value: level, label: level.toUpperCase() })),
              ]}
              value={params.cefrLevel}
            />
            {filtered && (
              <Button
                onClick={() => {
                  setSearchInput('')
                  setQuery({}, { replace: true })
                }}
                type="button"
                variant="ghost"
              >
                <X aria-hidden="true" size={17} />
                {t('sa.filters.clear')}
              </Button>
            )}
          </div>
          <div className="sa-filters">
            <Input
              label={t('sa.filters.search')}
              leadingIcon={<Search size={16} />}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder={t('words.searchPlaceholder')}
              type="search"
              value={searchInput}
              wrapperClassName="sa-filters__search"
            />
            <Select
              label={t('words.partOfSpeech')}
              onChange={(event) => setParams({ partOfSpeechId: event.target.value })}
              options={[
                { value: '', label: t('words.allParts') },
                ...partsOfSpeech.map((item) => ({ value: String(item.id), label: labels.partOfSpeech(item.title) })),
              ]}
              value={String(params.partOfSpeechId ?? '')}
            />
            <Select
              label={t('words.dictionary')}
              onChange={(event) => setParams({ dictionaryId: event.target.value })}
              options={[
                { value: '', label: t('words.allDictionaries') },
                ...dictionaries.map((item) => ({ value: String(item.id), label: item.title })),
              ]}
              value={String(params.dictionaryId ?? '')}
            />
            <Select
              label={t('words.missingFilter')}
              onChange={(event) => setParams({ missing: event.target.value })}
              options={[
                { value: '', label: t('words.allWords') },
                ...WORD_GAPS.map((gap) => ({ value: gap, label: t(`words.gaps.${gap}`) })),
              ]}
              value={params.missing ?? ''}
            />
          </div>
        </div>

        {words.isPending ? (
          <SkeletonRows label={t('common.loading')} />
        ) : words.isError ? (
          <ErrorState
            description={errorMessage(words.error)}
            onRetry={() => void words.refetch()}
            title={t('common.loadError')}
          />
        ) : data && data.items.length === 0 ? (
          <EmptyState
            description={filtered ? t('words.emptyHint') : t('words.emptyAll')}
            icon={<BookOpen size={20} />}
            title={t('words.empty')}
          />
        ) : data ? (
          <>
            <div className={`sa-table-wrap${words.isPlaceholderData ? ' sa-table-wrap--busy' : ''}`}>
              <table className="sa-table">
                <thead>
                  <tr>
                    <th scope="col">{t('words.word')}</th>
                    <th scope="col">{t('words.translation')}</th>
                    <th scope="col">{t('words.partOfSpeech')}</th>
                    <th scope="col">{t('words.level')}</th>
                    <th scope="col"><span className="sr-only">{t('sa.table.actions')}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((word) => (
                    <tr key={word.id}>
                      <td data-label={t('words.word')}>
                        <span className="wd-row-word">
                          <Link to={`/words/${word.id}`}>{word.value}</Link>
                          {word.pronunciation && <span className="wd-ipa">{word.pronunciation}</span>}
                        </span>
                      </td>
                      <td data-label={t('words.translation')}>
                        {word.translations.length > 0 ? (
                          word.translations.map((item) => item.value).join(', ')
                        ) : (
                          <span className="sa-badge sa-badge--inactive">{t('words.missing')}</span>
                        )}
                      </td>
                      <td data-label={t('words.partOfSpeech')}>{word.partOfSpeech.title === 'unknown' ? <span className="sa-muted">—</span> : labels.partOfSpeech(word.partOfSpeech.title)}</td>
                      <td data-label={t('words.level')}>{word.cefrLevel ? <span className="wd-level">{word.cefrLevel.toUpperCase()}</span> : '—'}</td>
                      <td className="sa-table__actions">
                        <div className="sa-row-actions">
                          <Link
                            aria-label={t('words.editItem', { name: word.value })}
                            className="icon-button"
                            title={t('sa.actionsUi.edit')}
                            to={`/words/${word.id}`}
                          >
                            <Pencil aria-hidden="true" size={16} />
                          </Link>
                          {can('word:delete') && (
                            <Button
                              aria-label={t('words.deleteItem', { name: word.value })}
                              className="icon-button sa-danger-icon"
                              onClick={() => setDeleting(word)}
                              title={t('sa.actionsUi.delete')}
                              type="button"
                              variant="ghost"
                            >
                              <Trash2 aria-hidden="true" size={16} />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              onPageChange={(page) => setParams({ page: String(page) })}
              page={data.page}
              pageSize={data.pageSize}
              total={data.total}
            />
          </>
        ) : null}
      </GlassCard>

      <NewWordModal dictionaryId={params.dictionaryId} onClose={() => setCreating(false)} open={creating} />
      <DeleteWordDialog onClose={() => setDeleting(null)} onDeleted={() => undefined} word={deleting} />
    </div>
  )
}

import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
} from '@tanstack/react-query'
import { BookOpen, Search } from 'lucide-react'
import * as m from 'motion/react-m'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { PageHeading } from '../../components/layout/PageHeading'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'
import { GlassCard } from '../../components/ui/GlassCard'
import { Input } from '../../components/ui/Input'
import { Loading } from '../../components/ui/Loading'
import { Select } from '../../components/ui/Select'
import { usePageTitle } from '../../hooks/usePageTitle'
import { getAuthSession } from '../../services/auth-session'
import {
  listDictionaries,
  searchWords,
} from '../../services/dictionary'
import { WordActions } from './WordActions'
import { WordEntry } from './WordEntry'
import { WordIdeas } from './WordIdeas'
import { canReadWordDetails, useWordDetails } from './word-details'
import { errorText } from '../../lib/error-text'

/** The word list and the entry stack below this width. */
const stackedLayout = '(max-width: 720px)'

export function DictionaryPage() {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const entryRef = useRef<HTMLDivElement>(null)
  const permissions = getAuthSession()?.permissions ?? []
  const canReadDetails = canReadWordDetails()
  const search = searchParams.get('search') ?? ''
  const dictionaryId = searchParams.get('dictionaryId') ?? ''
  const q = search.trim()
  // The field keeps its own text, because the address updates too slowly to
  // type into. Text typed here goes to the address after a short pause; a
  // search made elsewhere (the top bar, the back button) comes from it.
  const [text, setText] = useState(search)
  const [sentSearch, setSentSearch] = useState(search)
  const [seenSearch, setSeenSearch] = useState(search)
  if (search !== seenSearch) {
    setSeenSearch(search)
    if (search !== sentSearch) {
      setSentSearch(search)
      setText(search)
    }
  }
  usePageTitle(t('dictionary.title'))

  const dictionariesQuery = useQuery({
    queryKey: ['dictionaries'],
    queryFn: ({ signal }) => listDictionaries(signal),
  })
  const wordsQuery = useInfiniteQuery({
    queryKey: ['word-search', q, dictionaryId],
    queryFn: ({ pageParam, signal }) =>
      searchWords({ q, dictionaryId, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: ({ page, pageSize, total }) =>
      page * pageSize < total ? page + 1 : undefined,
    placeholderData: keepPreviousData,
  })
  const words = wordsQuery.data?.pages.flatMap((page) => page.items) ?? []
  const total = wordsQuery.data?.pages[0]?.total ?? 0

  // An opened word wins; otherwise a search shows its best match.
  const openedId = Number(searchParams.get('word')) || undefined
  const selectedId = openedId ?? (q ? words[0]?.id : undefined)
  const detailsQuery = useWordDetails(selectedId)

  function updateParams(changes: Record<string, string>) {
    const next = new URLSearchParams(searchParams)
    setSentSearch(text)
    for (const [key, value] of Object.entries({ search: text, ...changes })) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setSearchParams(next, { replace: !changes.word })
  }

  const sendText = useEffectEvent(() => updateParams({ word: '' }))
  useEffect(() => {
    if (text === sentSearch) return
    const timer = window.setTimeout(sendText, 200)
    return () => window.clearTimeout(timer)
  }, [sentSearch, text])

  function openWord(wordId: number) {
    updateParams({ word: String(wordId) })
    if (window.matchMedia(stackedLayout).matches) {
      entryRef.current?.scrollIntoView({ block: 'start' })
    }
  }

  return (
    <div className="page-stack">
      <PageHeading
        description={t('dictionary.subtitle')}
        title={t('dictionary.title')}
      />
      <section className="dictionary-layout">
        <GlassCard className="dictionary-results">
          <div className="word-search">
            <Input
              label={t('dictionary.searchLabel')}
              leadingIcon={<Search size={18} />}
              onChange={(event) => setText(event.target.value)}
              placeholder={t('dictionary.searchPlaceholder')}
              type="search"
              value={text}
            />
            <Select
              label={t('dictionary.levelFilter')}
              onChange={(event) =>
                updateParams({ dictionaryId: event.target.value, word: '' })
              }
              options={[
                { value: '', label: t('dictionary.allLevels') },
                ...(dictionariesQuery.data ?? []).map((dictionary) => ({
                  value: String(dictionary.id),
                  label: dictionary.title,
                })),
              ]}
              value={dictionaryId}
            />
          </div>

          {wordsQuery.isPending ? (
            <Loading label={t('common.loading')} />
          ) : wordsQuery.isError ? (
            <ErrorState
              description={errorText(wordsQuery.error)}
              onRetry={() => void wordsQuery.refetch()}
              title={t('common.loadError')}
            />
          ) : words.length === 0 ? (
            <EmptyState
              description={
                q || dictionaryId
                  ? t('dictionary.noResults')
                  : t('dictionary.noWords')
              }
              icon={<BookOpen size={24} />}
              title={t('dictionary.emptyTitle')}
            />
          ) : (
            <>
              <p aria-live="polite" className="word-count">
                {t('word.shown', { shown: words.length, total })}
              </p>
              <m.ul className="word-results" layoutScroll>
                {words.map((word, index) => (
                  <li key={word.id} style={{ '--index': Math.min(index % 30, 14) } as CSSProperties}>
                    <button
                      aria-current={word.id === selectedId || undefined}
                      onClick={() => openWord(word.id)}
                      type="button"
                    >
                      {word.id === selectedId && (
                        <m.span
                          aria-hidden="true"
                          className="word-results__marker"
                          layoutId="open-word"
                          transition={{ damping: 30, stiffness: 340, type: 'spring' }}
                        />
                      )}
                      <strong>{word.value}</strong>
                      <span>{word.pronunciation}</span>
                      <small>{word.cefrLevel?.toUpperCase()}</small>
                    </button>
                  </li>
                ))}
                {wordsQuery.hasNextPage && (
                  <li>
                    <Button
                      className="word-results__more"
                      loading={wordsQuery.isFetchingNextPage}
                      onClick={() => void wordsQuery.fetchNextPage()}
                      type="button"
                      variant="secondary"
                    >
                      {t('word.loadMore')}
                    </Button>
                  </li>
                )}
              </m.ul>
            </>
          )}
          <p className="word-source-note">
            {t('dictionary.demoVocabularyNote')}
          </p>
        </GlassCard>

        <div className="entry-column" ref={entryRef}>
          <GlassCard className="entry-card">
            {selectedId === undefined ? (
              <WordIdeas onSelect={openWord} />
            ) : !canReadDetails ? (
              <p className="detail-unavailable">
                {t('dictionary.detailsUnavailable')}
              </p>
            ) : detailsQuery.isPending ? (
              <Loading label={t('common.loading')} />
            ) : detailsQuery.isError ? (
              <ErrorState
                description={errorText(detailsQuery.error)}
                onRetry={() => void detailsQuery.refetch()}
                title={t('common.loadError')}
              />
            ) : (
              <>
                <WordEntry
                  key={`entry-${detailsQuery.data.id}`}
                  onSelectWord={openWord}
                  word={detailsQuery.data}
                />
                <WordActions
                  key={selectedId}
                  permissions={permissions}
                  wordId={selectedId}
                />
              </>
            )}
          </GlassCard>
        </div>
      </section>
    </div>
  )
}

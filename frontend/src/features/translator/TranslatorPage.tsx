import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import { Languages, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PageHeading } from '../../components/layout/PageHeading'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'
import { GlassCard } from '../../components/ui/GlassCard'
import { Input } from '../../components/ui/Input'
import { Loading } from '../../components/ui/Loading'
import { usePageTitle } from '../../hooks/usePageTitle'
import { getAuthSession } from '../../services/auth-session'
import { searchWords } from '../../services/dictionary'
import { TranslatorRow } from './TranslatorRow'
import { errorText } from '../../lib/error-text'

export function TranslatorPage() {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const [term, setTerm] = useState('')
  const permissions = getAuthSession()?.permissions ?? []
  const canTranslate =
    permissions.includes('word:get-all') &&
    permissions.includes('translation:get-all')

  usePageTitle(t('translator.title'))

  // The server is asked once the person stops typing for a moment.
  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(search.trim()), 200)
    return () => window.clearTimeout(timer)
  }, [search])

  const contentQuery = useInfiniteQuery({
    queryKey: ['translator', term],
    queryFn: ({ pageParam, signal }) => searchWords({ q: term, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: ({ page, pageSize, total }) =>
      page * pageSize < total ? page + 1 : undefined,
    placeholderData: keepPreviousData,
    enabled: canTranslate,
  })
  const results = contentQuery.data?.pages.flatMap((page) => page.items) ?? []
  const total = contentQuery.data?.pages[0]?.total ?? 0

  if (!canTranslate) {
    return (
      <div className="page-stack">
        <PageHeading
          description={t('translator.subtitle')}
          title={t('translator.title')}
        />
        <GlassCard className="content-card">
          <EmptyState
            description={t('translator.permissionRequired')}
            icon={<Languages size={24} />}
            title={t('translator.unavailable')}
          />
        </GlassCard>
      </div>
    )
  }

  if (contentQuery.isPending) {
    return <Loading label={t('common.loading')} />
  }

  if (contentQuery.isError) {
    return (
      <div className="page-stack">
        <PageHeading
          description={t('translator.subtitle')}
          title={t('translator.title')}
        />
        <GlassCard className="content-card">
          <ErrorState
            description={errorText(contentQuery.error)}
            onRetry={() => void contentQuery.refetch()}
            title={t('common.loadError')}
          />
        </GlassCard>
      </div>
    )
  }

  return (
    <div className="page-stack">
      <PageHeading
        description={t('translator.subtitle')}
        title={t('translator.title')}
      />
      <GlassCard className="translator-card">
        <Input
          aria-label={t('translator.searchLabel')}
          label={t('translator.searchLabel')}
          leadingIcon={<Search size={26} />}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t('translator.searchPlaceholder')}
          type="search"
          value={search}
        />
        <div className="results-caption">
          <span>{t('translator.results')}</span>
          <span className="count-badge">{total}</span>
        </div>
        <div className="translator-results" aria-live="polite">
          {results.length === 0 ? (
            <EmptyState
              description={
                term
                  ? t('translator.noResults')
                  : t('translator.emptyVocabulary')
              }
              icon={<Search size={24} />}
              title={
                term
                  ? t('translator.noMatches')
                  : t('translator.emptyVocabularyTitle')
              }
            />
          ) : (
            results.map((word) => <TranslatorRow key={word.id} word={word} />)
          )}
        </div>
        {contentQuery.hasNextPage && (
          <Button loading={contentQuery.isFetchingNextPage} onClick={() => void contentQuery.fetchNextPage()} type="button" variant="secondary">
            {t('word.loadMore')}
          </Button>
        )}
        <p className="translator-data-note">{t('translator.dataNote')}</p>
      </GlassCard>
    </div>
  )
}

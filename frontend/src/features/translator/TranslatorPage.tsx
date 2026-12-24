import { useQuery } from '@tanstack/react-query'
import { Languages, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PageHeading } from '../../components/layout/PageHeading'
import { EmptyState } from '../../components/ui/EmptyState'
import { ErrorState } from '../../components/ui/ErrorState'
import { GlassCard } from '../../components/ui/GlassCard'
import { Input } from '../../components/ui/Input'
import { Loading } from '../../components/ui/Loading'
import { SpeakerButton } from '../../components/ui/SpeakerButton'
import { usePageTitle } from '../../hooks/usePageTitle'
import { getAuthSession } from '../../services/auth-session'
import {
  listMeanings,
  listPronunciations,
  listTranslations,
  listWords,
} from '../../services/dictionary'

export function TranslatorPage() {
  const { t } = useTranslation()
  const [search, setSearch] = useState('')
  const permissions = getAuthSession()?.permissions ?? []
  const canTranslate =
    permissions.includes('word:get-all') &&
    permissions.includes('translation:get-all')

  usePageTitle(t('translator.title'))

  const contentQuery = useQuery({
    queryKey: ['translator-content'],
    queryFn: async ({ signal }) => {
      const [words, translations, meanings, pronunciations] = await Promise.all([
        listWords(signal),
        listTranslations(signal),
        permissions.includes('meaning:get-all')
          ? listMeanings(signal)
          : Promise.resolve([]),
        permissions.includes('pronunciation:get-all')
          ? listPronunciations(signal)
          : Promise.resolve([]),
      ])
      return { words, translations, meanings, pronunciations }
    },
    enabled: canTranslate,
  })

  const results = useMemo(() => {
    const term = search.trim().toLocaleLowerCase()
    const data = contentQuery.data
    if (!data) return []

    const translationsByWordId = new Map<number, typeof data.translations>()
    for (const translation of data.translations) {
      const translations = translationsByWordId.get(translation.wordId) ?? []
      translations.push(translation)
      translationsByWordId.set(translation.wordId, translations)
    }
    const levelByWordId = new Map<number, string>()
    for (const meaning of data.meanings) {
      if (meaning.cefrLevel && !levelByWordId.has(meaning.wordId)) {
        levelByWordId.set(meaning.wordId, meaning.cefrLevel)
      }
    }
    const pronunciationByWordId = new Map<number, string>()
    for (const pronunciation of data.pronunciations) {
      if (!pronunciationByWordId.has(pronunciation.wordId)) {
        pronunciationByWordId.set(pronunciation.wordId, pronunciation.value)
      }
    }

    return data.words.flatMap((word) => {
      const wordMatches = `${word.value} ${word.normalizedValue}`
        .toLocaleLowerCase()
        .includes(term)
      const wordTranslations = translationsByWordId.get(word.id) ?? []
      const matchingTranslations = wordTranslations.filter((translation) =>
        translation.value.toLocaleLowerCase().includes(term),
      )

      if (term && !wordMatches && matchingTranslations.length === 0) return []
      return [
        {
          word,
          translations:
            term && !wordMatches ? matchingTranslations : wordTranslations,
          level: levelByWordId.get(word.id),
          pronunciation: pronunciationByWordId.get(word.id),
        },
      ]
    })
  }, [contentQuery.data, search])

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
            description={contentQuery.error.message}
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
          leadingIcon={<Search size={18} />}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t('translator.searchPlaceholder')}
          type="search"
          value={search}
        />
        <div className="results-caption">
          <span>{t('translator.results')}</span>
          <span className="count-badge">{results.length}</span>
        </div>
        <div className="translator-results" aria-live="polite">
          {results.length === 0 ? (
            <EmptyState
              description={
                search.trim()
                  ? t('translator.noResults')
                  : t('translator.emptyVocabulary')
              }
              icon={<Search size={24} />}
              title={
                search.trim()
                  ? t('translator.noMatches')
                  : t('translator.emptyVocabularyTitle')
              }
            />
          ) : (
            results.map(({ level, pronunciation, translations, word }) => (
              <article className="translator-result" key={word.id}>
                <div className="translator-result__heading">
                  <h2>{word.value}</h2>
                  <SpeakerButton
                    label={t('common.playPronunciation', { word: word.value })}
                    unavailableLabel={t('common.speechUnavailable')}
                    word={word.value}
                  />
                </div>
                <div className="translator-result__metadata">
                  {level && (
                    <span className="level-badge">{level.toUpperCase()}</span>
                  )}
                  <span className="translator-result__pronunciation">
                    {pronunciation ?? t('translator.pronunciationUnavailable')}
                  </span>
                </div>
                <div className="translator-result__translations">
                  {translations.length ? (
                    translations.map((translation) => (
                      <span key={translation.id}>{translation.value}</span>
                    ))
                  ) : (
                    <span>{t('translator.noTranslation')}</span>
                  )}
                </div>
              </article>
            ))
          )}
        </div>
        <p className="translator-data-note">{t('translator.dataNote')}</p>
      </GlassCard>
    </div>
  )
}

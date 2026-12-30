import { useQuery } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { PageHeading } from '../../components/layout/PageHeading'
import { ErrorState } from '../../components/ui/ErrorState'
import { GlassCard } from '../../components/ui/GlassCard'
import { Loading } from '../../components/ui/Loading'
import { Select } from '../../components/ui/Select'
import { usePageTitle } from '../../hooks/usePageTitle'
import { gameLevels, loadGameWords } from './game-words'
import type { GameLevel, GameWord } from './game-words'
import { errorText } from '../../lib/error-text'
import './games.css'

interface GameFrameProps {
  game: 'pairs' | 'letters' | 'search' | 'listening'
  wordCount: number
  fits: (english: string) => boolean
  children: (words: GameWord[], playAgain: () => void) => ReactNode
}

/** Heading, level and words of a game for one. A new round is a new `key`. */
export function GameFrame({ children, fits, game, wordCount }: GameFrameProps) {
  const { t } = useTranslation()
  const [level, setLevel] = useState<GameLevel>('mine')
  const title = t(`games.${game}.title`)
  usePageTitle(title)
  const words = useQuery({
    queryKey: ['game-words', game, level],
    queryFn: ({ signal }) => loadGameWords(wordCount, level, fits, signal),
    // Words must not change in the middle of a round.
    staleTime: Infinity,
    gcTime: 0,
    refetchOnReconnect: false,
  })

  return (
    <div className="page-stack">
      <Link className="game-back" to="/games">
        <ArrowLeft aria-hidden="true" size={18} />
        {t('games.all')}
      </Link>
      <div className="game-top">
        <PageHeading description={t(`games.${game}.how`)} title={title} />
        <Select
          label={t('games.words')}
          onChange={(event) => setLevel(event.target.value as GameLevel)}
          options={gameLevels.map((value) => ({
            value,
            label: value === 'mine' ? t('games.mine') : value.toUpperCase(),
          }))}
          value={level}
        />
      </div>
      {words.isFetching ? (
        <Loading label={t('common.loading')} />
      ) : words.isError ? (
        <GlassCard className="content-card">
          <ErrorState
            description={errorText(words.error)}
            onRetry={() => void words.refetch()}
            title={t('common.loadError')}
          />
        </GlassCard>
      ) : (words.data?.length ?? 0) < wordCount ? (
        <GlassCard className="game-message">
          <p role="status">{t('games.fewWords')}</p>
        </GlassCard>
      ) : (
        <div key={`${level}-${words.dataUpdatedAt}`}>
          {children(words.data!, () => void words.refetch())}
        </div>
      )}
    </div>
  )
}

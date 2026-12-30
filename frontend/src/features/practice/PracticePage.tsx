import { useQuery } from '@tanstack/react-query'
import { Headphones, Mic } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router-dom'
import { PageHeading } from '../../components/layout/PageHeading'
import { ErrorState } from '../../components/ui/ErrorState'
import { GlassCard } from '../../components/ui/GlassCard'
import { Loading } from '../../components/ui/Loading'
import { usePageTitle } from '../../hooks/usePageTitle'
import { errorText } from '../../lib/error-text'
import { useLearnerSettings } from '../dashboard/learner-settings'
import { loadPracticeItems, practiceKinds, practiceLevels, roundLength } from './practice-items'
import type { PracticeKind, PracticeLevel } from './practice-items'
import { PracticeRound } from './PracticeRound'
import { canListen } from './use-recognition'
import '../games/games.css'
import './practice.css'

export type Skill = 'speaking' | 'listening'

/** Reading aloud and writing down what is heard, with random texts of the chosen level. */
export function PracticePage({ skill }: { skill: Skill }) {
  const { t } = useTranslation()
  usePageTitle(t(`practice.${skill}`))
  const settings = useLearnerSettings()
  const [chosenLevel, setChosenLevel] = useState<PracticeLevel | null>(null)
  const [kind, setKind] = useState<PracticeKind>('sentences')
  const ownLevel = practiceLevels.find((value) => value === settings.data?.level)
  const level = chosenLevel ?? ownLevel ?? 'a1'
  const isUnsupported = skill === 'speaking' && !canListen

  const items = useQuery({
    queryKey: ['practice', skill, level, kind],
    queryFn: ({ signal }) => loadPracticeItems(level, kind, signal),
    enabled: !isUnsupported && !settings.isLoading,
    // The texts must not change in the middle of a round.
    staleTime: Infinity,
    gcTime: 0,
    refetchOnReconnect: false,
  })

  return (
    <div className="page-stack">
      <PageHeading description={t(`practice.${skill}How`)} title={t('practice.title')} />
      <nav aria-label={t('practice.title')} className="practice-tabs">
        <NavLink to="/practice/speaking">
          <Mic aria-hidden="true" size={22} strokeWidth={1.8} />
          {t('practice.speaking')}
        </NavLink>
        <NavLink to="/practice/listening">
          <Headphones aria-hidden="true" size={22} strokeWidth={1.8} />
          {t('practice.listening')}
        </NavLink>
      </nav>

      {isUnsupported ? (
        <GlassCard className="game-message">
          <div role="status">
            <h2 className="practice-message__title">{t('practice.unsupported')}</h2>
            <p>{t('practice.unsupportedHint')}</p>
          </div>
        </GlassCard>
      ) : (
        <>
          <div className="practice-options">
            <div aria-label={t('games.level')} className="listening__modes" role="group">
              {practiceLevels.map((value) => (
                <button
                  aria-pressed={level === value}
                  key={value}
                  onClick={() => setChosenLevel(value)}
                  type="button"
                >
                  {value.toUpperCase()}
                </button>
              ))}
            </div>
            <div aria-label={t('practice.kind')} className="listening__modes" role="group">
              {practiceKinds.map((value) => (
                <button aria-pressed={kind === value} key={value} onClick={() => setKind(value)} type="button">
                  {t(`practice.${value}`)}
                </button>
              ))}
            </div>
          </div>
          {items.isError ? (
            <GlassCard className="content-card">
              <ErrorState
                description={errorText(items.error)}
                onRetry={() => void items.refetch()}
                title={t('common.loadError')}
              />
            </GlassCard>
          ) : items.isPending || items.isFetching ? (
            <Loading label={t('common.loading')} />
          ) : items.data.length < roundLength ? (
            <GlassCard className="game-message">
              <p role="status">{t('games.fewWords')}</p>
            </GlassCard>
          ) : (
            <PracticeRound
              items={items.data}
              key={`${skill}-${level}-${kind}-${items.dataUpdatedAt}`}
              kind={kind}
              onAgain={() => void items.refetch()}
              skill={skill}
            />
          )}
        </>
      )}
    </div>
  )
}

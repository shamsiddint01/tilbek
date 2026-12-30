import { useEffect, useEffectEvent, useMemo, useReducer, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  ArrowLeft,
  ArrowRight,
  Gamepad2,
  Settings2,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { intlLocale } from '../../i18n/locales'
import { Button } from '../../components/ui/Button'
import { PageHeading } from '../../components/layout/PageHeading'
import { Select } from '../../components/ui/Select'
import { FinishedRound } from '../progress/FinishedRound'
import { usePageTitle } from '../../hooks/usePageTitle'
import { getAuthSession } from '../../services/auth-session'
import {
  listNinjaLeaderboard,
  recordNinjaGameScore,
} from '../../services/game'
import type { NinjaLeaderboardEntry } from '../../services/game'
import { Celebrate } from '../../components/motion/Celebrate'
import { CountUp } from '../../components/motion/CountUp'
import { NinjaAnswers } from './NinjaAnswers'
import { NinjaScene } from './NinjaScene'
import { useFullScreen } from './use-full-screen'
import { AddMissed } from '../games/AddMissed'
import { RoundReview } from '../games/RoundReview'
import '../games/games.css'
import {
  GAME_DURATION_SECONDS,
  dealWords,
  getCurrentWord,
  getPlanetForProgress,
  initialNinjaGameState,
  isCorrectAnswer,
  ninjaGameReducer,
} from './game-logic'
import {
  gameCefrLevels,
  isGameCefrFilter,
  loadNinjaGameVocabulary,
} from './game-vocabulary'
import type { GameCefrFilter } from './game-vocabulary'
import { playGameSound } from './game-audio'
import { errorText } from '../../lib/error-text'
import './ninja.css'

const jumpAnimationDuration = 650
/** Time to read the right answer after a wrong one. */
const missedDuration = 1500
const gameWordCountOptions = [10, 20, 30, 50, 100] as const
const gameDurationOptions = [15, 30, 45, 60, 90] as const

type LeaderboardStatus = 'loading' | 'ready' | 'error'

export function NinjaGamePage() {
  const { i18n, t } = useTranslation()
  const [durationSeconds, setDurationSeconds] = useState(GAME_DURATION_SECONDS)
  const [wordCount, setWordCount] = useState(20)
  const [levelFilter, setLevelFilter] = useState<GameCefrFilter>('all')
  const [game, dispatch] = useReducer(
    ninjaGameReducer,
    initialNinjaGameState,
  )
  const [chosen, setChosen] = useState<string | null>(null)
  const [muted, setMuted] = useState(false)
  const [timeLeft, setTimeLeft] = useState(durationSeconds)
  const [leaderboard, setLeaderboard] = useState<NinjaLeaderboardEntry[]>([])
  const [leaderboardStatus, setLeaderboardStatus] =
    useState<LeaderboardStatus>('loading')
  const [leaderboardError, setLeaderboardError] = useState('')
  const [scoreSaveError, setScoreSaveError] = useState('')
  const [savingScore, setSavingScore] = useState(false)
  const stage = useFullScreen()
  const hudRef = useRef<HTMLDivElement | null>(null)
  const reviewRef = useRef<HTMLDivElement | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const mutedRef = useRef(muted)
  const mountedRef = useRef(true)
  const startedAtRef = useRef<number | null>(null)
  const timeExpiredRef = useRef(false)
  const finishSoundPlayedRef = useRef(false)
  const submittedRunRef = useRef(false)
  const progress = game.completedWords.length
  const visibleTimeLeft =
    game.status === 'ready' ? durationSeconds : timeLeft
  const elapsedSeconds = durationSeconds - visibleTimeLeft
  const gameDurationMs = durationSeconds * 1000
  const displayedProgress =
    game.phase === 'jumping' ? Math.max(progress - 1, 0) : progress
  const planet = getPlanetForProgress(displayedProgress)
  const currentWord = getCurrentWord(game)
  const isComplete = game.status === 'game-over'
  const session = getAuthSession()
  const currentUsername = session?.username
  const permissions = session?.permissions ?? []
  const canLoadVocabulary = [
    'word:get-all',
    'translation:get-all',
    'meaning:get-all',
    'learning-progress:get-all',
  ].every((permission) => permissions.includes(permission))

  usePageTitle(t('game.title'))

  const vocabularyQuery = useQuery({
    queryKey: ['ninja-game-vocabulary', session?.username, wordCount, levelFilter],
    enabled: canLoadVocabulary,
    queryFn: ({ signal }) => loadNinjaGameVocabulary(wordCount, levelFilter, signal),
  })
  const vocabulary = vocabularyQuery.data
  const gameDeck = vocabulary?.words ?? []

  const progressPercent = useMemo(
    () => Math.min((elapsedSeconds / durationSeconds) * 100, 100),
    [durationSeconds, elapsedSeconds],
  )

  useEffect(() => {
    let active = true
    listNinjaLeaderboard()
      .then((entries) => {
        if (!active) return
        setLeaderboard(entries)
        setLeaderboardStatus('ready')
        setLeaderboardError('')
      })
      .catch((error: unknown) => {
        if (!active) return
        setLeaderboardStatus('error')
        setLeaderboardError(errorText(error))
      })

    return () => {
      active = false
    }
  }, [])

  // The settings close when a game starts: bring the time, the word and its answers into view.
  useEffect(() => {
    if (game.status === 'playing') hudRef.current?.scrollIntoView({ block: 'start' })
  }, [game.status])

  useEffect(() => {
    mutedRef.current = muted
  }, [muted])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (game.planetTransition && !muted) {
      playSound(audioContextRef, 'transition')
    }
  }, [game.planetTransition, muted])

  useEffect(() => {
    if (game.status !== 'game-over' || finishSoundPlayedRef.current) return
    finishSoundPlayedRef.current = true
    if (game.completedWords.length > 0 && !muted) {
      playSound(audioContextRef, 'victory')
    }
  }, [game.completedWords.length, game.status, muted])

  useEffect(() => {
    const startedAt = startedAtRef.current
    if (game.status !== 'playing' || startedAt === null) return

    const updateTime = () => {
      const remaining = Math.max(
        0,
        Math.ceil((startedAt + gameDurationMs - Date.now()) / 1000),
      )
      setTimeLeft((current) => (current === remaining ? current : remaining))
      if (remaining === 0 && !timeExpiredRef.current) {
        timeExpiredRef.current = true
        dispatch({ type: 'time-expired' })
      }
    }

    updateTime()
    const timer = window.setInterval(updateTime, 100)
    return () => window.clearInterval(timer)
  }, [gameDurationMs, game.status])

  const showNextWord = useEffectEvent(() => {
    const needsNewDeck = game.currentIndex + 1 >= game.deck.length
    setChosen(null)
    dispatch({
      type: 'next-word',
      nextDeck:
        needsNewDeck && vocabulary
          ? dealWords(vocabulary.words, vocabulary.pool)
          : undefined,
    })
  })

  useEffect(() => {
    if (game.status !== 'playing' || game.phase === 'idle') return

    const timer = window.setTimeout(
      () => showNextWord(),
      game.phase === 'jumping' ? jumpAnimationDuration : missedDuration,
    )

    return () => window.clearTimeout(timer)
  }, [game.phase, game.status])

  useEffect(() => {
    if (
      game.status !== 'game-over' ||
      game.completedWords.length === 0 ||
      submittedRunRef.current
    ) {
      return
    }

    submittedRunRef.current = true
    setSavingScore(true)
    setScoreSaveError('')
    recordNinjaGameScore(game.completedWords.length)
      .then(() => listNinjaLeaderboard())
      .then((entries) => {
        if (!mountedRef.current) return
        setLeaderboard(entries)
        setLeaderboardStatus('ready')
      })
      .catch((error: unknown) => {
        if (!mountedRef.current) return
        setScoreSaveError(errorText(error))
      })
      .finally(() => {
        if (mountedRef.current) setSavingScore(false)
      })
  }, [game.completedWords.length, game.score, game.status])

  useEffect(
    () => () => {
      const context = audioContextRef.current
      if (context && context.state !== 'closed') {
        void context.close()
      }
    },
    [],
  )

  function startGame() {
    if (!canLoadVocabulary || !vocabulary || gameDeck.length === 0) return
    startedAtRef.current = Date.now()
    timeExpiredRef.current = false
    finishSoundPlayedRef.current = false
    submittedRunRef.current = false
    setTimeLeft(durationSeconds)
    setChosen(null)
    setScoreSaveError('')
    dispatch({ type: 'start', deck: dealWords(vocabulary.words, vocabulary.pool) })
  }

  function chooseAnswer(choice: string) {
    if (!currentWord || game.status !== 'playing' || game.phase !== 'idle') {
      return
    }

    setChosen(choice)
    if (!muted) {
      if (isCorrectAnswer(currentWord, choice)) {
        playSound(audioContextRef, 'correct')
        playSound(audioContextRef, 'jump')
      } else {
        playSound(audioContextRef, 'incorrect')
      }
    }
    dispatch({ type: 'answer', answer: choice })
  }

  /** The analysis is below the game, so it shows only outside the full screen. */
  function showReview() {
    stage.close()
    window.setTimeout(() => {
      reviewRef.current?.scrollIntoView({ block: 'start' })
      reviewRef.current?.focus({ preventScroll: true })
    }, 300)
  }

  const missedIds = [
    ...new Set(game.answers.filter(({ isRight }) => !isRight).map(({ word }) => Number(word.id))),
  ]
  const planetLabel = t(`game.planets.${planet}`)

  return (
    <div className="page-stack ninja-game-page">
      <Link className="game-back" to="/games">
        <ArrowLeft aria-hidden="true" size={18} />
        {t('games.all')}
      </Link>
      <PageHeading
        description={t('game.subtitle')}
        title={t('game.title')}
      />
      <section
        aria-label={t('game.challenge')}
        className="ninja-game-panel"
      >
        <header className="ninja-game-header">
          <div className="ninja-game-header__title">
            <span className="ninja-game-header__icon">
              <Gamepad2 aria-hidden="true" size={19} />
            </span>
            <div>
              <p className="panel-eyebrow">{t('game.eyebrow')}</p>
              <h2>{t('game.challenge')}</h2>
            </div>
          </div>
          <button
            aria-pressed={!muted}
            className="ninja-mute-button"
            onClick={() => setMuted((value) => !value)}
            title={muted ? t('game.unmute') : t('game.mute')}
            type="button"
          >
            {muted ? (
              <VolumeX aria-hidden="true" size={17} />
            ) : (
              <Volume2 aria-hidden="true" size={17} />
            )}
            <span>{muted ? t('game.muted') : t('game.soundOn')}</span>
          </button>
        </header>

        {game.status !== 'playing' && (
          <section
            aria-label={t('game.settingsTitle')}
            className="ninja-game-settings"
          >
            <div className="ninja-game-settings__heading">
              <Settings2 aria-hidden="true" size={18} />
              <div>
                <h3>{t('game.settingsTitle')}</h3>
                <p>{t('game.settingsDescription')}</p>
              </div>
            </div>
            <div className="ninja-game-settings__fields">
              <Select
                label={t('game.timerSetting')}
                onChange={(event) =>
                  setDurationSeconds(Number(event.target.value))
                }
                options={gameDurationOptions.map((seconds) => ({
                  value: String(seconds),
                  label: t('game.secondsOption', { seconds }),
                }))}
                value={String(durationSeconds)}
              />
              <Select
                label={t('game.wordCountSetting')}
                onChange={(event) => setWordCount(Number(event.target.value))}
                options={gameWordCountOptions.map((count) => ({
                  value: String(count),
                  label: t('game.wordsOption', { count }),
                }))}
                value={String(wordCount)}
              />
              <Select
                label={t('game.levelSetting')}
                onChange={(event) => {
                  const value = event.target.value
                  if (isGameCefrFilter(value)) setLevelFilter(value)
                }}
                options={[
                  { value: 'all', label: t('game.allLevels') },
                  ...gameCefrLevels.map((level) => ({
                    value: level,
                    label: level.toUpperCase(),
                  })),
                ]}
                value={levelFilter}
              />
            </div>
            <p className="ninja-game-settings__note">
              {t('game.settingsNote')}
            </p>
            {!canLoadVocabulary ? (
              <p className="ninja-game-settings__message" role="alert">
                {t('game.vocabularyPermissionError')}
              </p>
            ) : vocabularyQuery.isPending ? (
              <p
                aria-live="polite"
                className="ninja-game-settings__message"
                role="status"
              >
                {t('game.vocabularyLoading')}
              </p>
            ) : vocabularyQuery.error ? (
              <div className="ninja-game-settings__message" role="alert">
                <p>{t('game.vocabularyLoadError')}</p>
                <p>
                  {errorText(vocabularyQuery.error)}
                </p>
                <Button
                  onClick={() => void vocabularyQuery.refetch()}
                  type="button"
                >
                  {t('game.retry')}
                </Button>
              </div>
            ) : gameDeck.length === 0 ? (
              <p className="ninja-game-settings__message" role="alert">
                {t('game.noVocabularyAvailable')}
              </p>
            ) : (
              <p
                aria-live="polite"
                className="ninja-game-settings__message"
                role="status"
              >
                {t('game.availableWords', {
                  available: gameDeck.length,
                  requested: wordCount,
                })}
              </p>
            )}
          </section>
        )}

        <div className={stage.big ? 'ninja-stage is-big' : 'ninja-stage'} ref={stage.ref}>
          <div className="ninja-game-hud" ref={hudRef}>
            <div className="ninja-game-hud__stats">
              <div className="ninja-hud-stat">
                <span>{t('game.height')}</span>
                <strong><span className="ninja-hud-pop" key={progress}>{progress}</span></strong>
              </div>
              <div className="ninja-hud-stat">
                <span>{t('game.timeLeft')}</span>
                <strong className={visibleTimeLeft <= 5 && game.status === 'playing' ? 'ninja-time-low' : ''}>
                  {visibleTimeLeft}s
                </strong>
              </div>
              <div className="ninja-hud-stat">
                <span>{t('game.score')}</span>
                <strong><CountUp value={game.score} /></strong>
              </div>
              <div className="ninja-hud-planet">
                <span>{t('game.currentPlanet')}</span>
                <strong>{planetLabel}</strong>
              </div>
            </div>
            <div
              aria-label={t('game.timeLeft')}
              aria-valuemax={durationSeconds}
              aria-valuemin={0}
              aria-valuenow={visibleTimeLeft}
              className="ninja-progress-track"
              role="progressbar"
            >
              <span style={{ width: `${progressPercent}%` }} />
            </div>
          </div>

          <NinjaScene
            big={stage.big}
            enteringLabel={t('game.enteringPlanet')}
            ninjaLabel={t('game.ninja')}
            onEnlarge={stage.open}
            onShrink={stage.close}
            phase={game.phase}
            planet={planet}
            planetLabel={planetLabel}
            progress={progress}
            promptLabel={t('game.translateFromUzbek')}
            running={game.status === 'playing' && game.phase === 'idle'}
            transitioning={game.planetTransition}
            word={game.status === 'playing' ? currentWord : undefined}
          />

          {game.status === 'ready' && (
            <div className="ninja-game-ready">
              <div>
                <p className="panel-eyebrow">{t('game.readyEyebrow')}</p>
                <h3>{t('game.readyTitle', { seconds: durationSeconds })}</h3>
                <p>
                  {t('game.readyDescription', {
                    seconds: durationSeconds,
                    count: gameDeck.length,
                  })}
                </p>
              </div>
              <Button
                disabled={
                  !canLoadVocabulary ||
                  gameDeck.length === 0 ||
                  vocabularyQuery.isPending ||
                  Boolean(vocabularyQuery.error)
                }
                onClick={startGame}
                type="button"
              >
                {t('game.start')}
                <ArrowRight aria-hidden="true" size={16} />
              </Button>
            </div>
          )}

          {game.status === 'playing' && currentWord && (
            <>
              <NinjaAnswers
                answer={currentWord.english}
                choices={currentWord.choices}
                chosen={chosen}
                key={`${game.currentIndex}-${currentWord.id}`}
                onChoose={chooseAnswer}
              />
              <p aria-live="polite" className="ninja-answer-note">
                {game.feedback === 'correct'
                  ? t('game.correctFeedback')
                  : game.feedback === 'incorrect'
                    ? t('game.incorrectFeedback', { answer: currentWord.english })
                    : t('game.keyboardNote')}
              </p>
            </>
          )}

          {isComplete && (
            <div
              aria-labelledby="ninja-result-title"
              className="ninja-game-result"
              role="status"
            >
              {progress > 0 && <Celebrate />}
              <p className="panel-eyebrow">{t('game.gameOverEyebrow')}</p>
              <h3 id="ninja-result-title">{t('game.gameOverTitle')}</h3>
              <p>{t('game.finalScore', { score: game.score })}</p>
              <p>{t('game.correctAnswers', { correct: progress })}</p>
              {game.answers.length > 0 && <FinishedRound activity="game" />}
              <Button onClick={startGame} type="button">
                {t('game.retry')}
                <ArrowRight aria-hidden="true" size={16} />
              </Button>
              {stage.big && (
                <Button onClick={showReview} type="button" variant="secondary">
                  {t('games.review.show')}
                </Button>
              )}
            </div>
          )}
        </div>

        {isComplete && (
          <div className="ninja-review" ref={reviewRef} tabIndex={-1}>
            {game.answers.length > 0 ? (
              <RoundReview
                words={game.answers.map(({ given, isRight, word }) => ({
                  id: Number(word.id),
                  english: word.english,
                  translation: word.uzbek,
                  given: isRight ? undefined : [given],
                  outcome: isRight ? 'right' : 'wrong',
                }))}
              />
            ) : (
              <p>{t('games.review.empty')}</p>
            )}
            <div className="game-result__actions">
              <AddMissed key={game.answers.length} wordIds={missedIds} />
            </div>
          </div>
        )}

        {(savingScore || scoreSaveError) && (
          <p
            aria-live="polite"
            className={scoreSaveError ? 'ninja-leaderboard-error' : 'ninja-score-saving'}
            role={scoreSaveError ? 'alert' : 'status'}
          >
            {scoreSaveError || t('game.savingScore')}
          </p>
        )}

        <section
          aria-labelledby="ninja-leaderboard-title"
          className="ninja-leaderboard"
        >
          <header className="ninja-leaderboard__header">
            <div>
              <p className="panel-eyebrow">{t('game.leaderboardEyebrow')}</p>
              <h3 id="ninja-leaderboard-title">
                <Trophy aria-hidden="true" size={19} />
                {t('game.leaderboardTitle')}
              </h3>
            </div>
            <span>{t('game.leaderboardBest')}</span>
          </header>
          {leaderboardStatus === 'loading' ? (
            <p className="ninja-leaderboard__message" role="status">
              {t('game.leaderboardLoading')}
            </p>
          ) : leaderboardStatus === 'error' ? (
            <p className="ninja-leaderboard-error" role="alert">
              {leaderboardError}
            </p>
          ) : leaderboard.length === 0 ? (
            <p className="ninja-leaderboard__message">
              {t('game.leaderboardEmpty')}
            </p>
          ) : (
            <div className="ninja-leaderboard__table-wrap" tabIndex={0}>
              <table>
                <thead>
                  <tr>
                    <th scope="col">{t('game.rank')}</th>
                    <th scope="col">{t('game.player')}</th>
                    <th scope="col">
                      <Timer aria-hidden="true" size={14} />
                      {t('game.height')}
                    </th>
                    <th scope="col">{t('game.score')}</th>
                    <th scope="col">{t('game.playedAt')}</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.map((entry, index) => (
                    <tr
                      className={
                        entry.username === currentUsername
                          ? 'ninja-leaderboard__current-player'
                          : undefined
                      }
                      key={entry.id}
                    >
                      <td>{index + 1}</td>
                      <th scope="row">{entry.username}</th>
                      <td>{entry.completedJumps}</td>
                      <td>{entry.score.toLocaleString(intlLocale(i18n.language))}</td>
                      <td>
                        <time dateTime={entry.createdAt}>
                          {new Intl.DateTimeFormat(intlLocale(i18n.language), {
                            dateStyle: 'short',
                            timeStyle: 'short',
                          }).format(new Date(entry.createdAt))}
                        </time>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <p className="ninja-game-note">
          {t('game.dataNote', {
            seconds: durationSeconds,
            count: gameDeck.length,
            level:
              levelFilter === 'all'
                ? t('game.allLevels')
                : levelFilter.toUpperCase(),
          })}
        </p>
      </section>
    </div>
  )
}

function playSound(
  audioContextRef: RefObject<AudioContext | null>,
  sound: Parameters<typeof playGameSound>[1],
) {
  if (typeof window === 'undefined' || !window.AudioContext) return
  const context = audioContextRef.current ?? new window.AudioContext()
  audioContextRef.current = context
  if (context.state === 'suspended') {
    void context.resume()
  }
  playGameSound(context, sound)
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Copy, X } from 'lucide-react'
import * as m from 'motion/react-m'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { Button } from '../../../components/ui/Button'
import { ErrorState } from '../../../components/ui/ErrorState'
import { GlassCard } from '../../../components/ui/GlassCard'
import { Loading } from '../../../components/ui/Loading'
import { usePageTitle } from '../../../hooks/usePageTitle'
import { cn } from '../../../lib/cn'
import { ApiError } from '../../../services/http'
import { answerRoom, getRoom, joinRoom, leaveRoom, startRoom } from '../../../services/rooms'
import type { RoomState } from '../../../services/rooms'
import { GameResult } from '../GameResult'
import { CountUp } from '../../../components/motion/CountUp'
import { answerMotion } from '../../../components/motion/answer-motion'
import { ScoreBar } from './ScoreBar'
import { errorText } from '../../../lib/error-text'

const bestPerQuestion = 150

/** The server refused for good: asking again will not help. */
const isRefused = (error: unknown): error is ApiError =>
  error instanceof ApiError && [403, 404, 409].includes(error.status)

export function RoomGame({ code, onLeave }: { code: string; onLeave: () => void }) {
  const { t } = useTranslation()
  usePageTitle(t('games.friends.title'))
  const queryClient = useQueryClient()
  const queryKey = ['game-room', code]
  const hasJoined = useRef(false)
  const room = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      if (hasJoined.current) return getRoom(code, signal)
      const joined = await joinRoom(code, signal)
      hasJoined.current = true
      return joined
    },
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchInterval: ({ state }) => {
      if (isRefused(state.error)) return false
      const msLeft = state.data?.msLeft
      // Ask right after the question ends, so everyone sees the next one together.
      return msLeft == null ? 1500 : Math.min(1000, msLeft + 40)
    },
    refetchIntervalInBackground: true,
  })

  const show = (next: RoomState) => queryClient.setQueryData(queryKey, next)
  const start = useMutation({ mutationFn: () => startRoom(code), onSuccess: show })
  const answer = useMutation({
    mutationFn: async ({ choice, index }: { index: number; choice: number }) => {
      // An older answer from the server must not replace the newer one.
      await queryClient.cancelQueries({ queryKey })
      return answerRoom(code, index, choice)
    },
    onSuccess: show,
    onError: () => void room.refetch(),
  })
  const leave = useMutation({ mutationFn: () => leaveRoom(code), onSettled: onLeave })

  if (isRefused(room.error)) {
    return (
      <GlassCard className="content-card">
        <ErrorState
          description={t(room.error.status === 409 ? 'games.friends.closed' : 'games.friends.notFoundHint')}
          title={t(room.error.status === 409 ? 'games.friends.cannotJoin' : 'games.friends.notFound')}
        />
        <div className="game-message">
          <Button onClick={onLeave} variant="secondary">{t('games.friends.back')}</Button>
        </div>
      </GlassCard>
    )
  }
  if (!room.data) {
    return room.isError ? (
      <GlassCard className="content-card">
        <ErrorState
          description={errorText(room.error)}
          onRetry={() => void room.refetch()}
          title={t('common.loadError')}
        />
      </GlassCard>
    ) : (
      <Loading label={t('common.loading')} />
    )
  }

  const state = room.data
  const isHost = state.hostId === state.myId
  const host = state.players.find(({ id }) => id === state.hostId)?.username ?? ''
  const canStart = isHost && state.players.filter(({ isHere }) => isHere).length > 1
  const startButton = isHost ? (
    <Button disabled={!canStart} loading={start.isPending} onClick={() => start.mutate()}>
      {t(state.phase === 'finished' ? 'games.again' : 'games.friends.start')}
    </Button>
  ) : (
    <p>{t('games.friends.waitHost', { name: host })}</p>
  )
  const leaveButton = (
    <Button loading={leave.isPending} onClick={() => leave.mutate()} variant="ghost">
      {t('games.friends.leave')}
    </Button>
  )

  return (
    <div className="page-stack">
      {room.isError && <p className="room-offline" role="status">{t('games.friends.offline')}</p>}
      {start.isError && <p className="room-offline" role="alert">{errorText(start.error)}</p>}
      {state.phase === 'lobby' && (
        <GlassCard className="lobby">
          <Invitation code={state.code} />
          <div className="lobby__players">
            <h2>{t('games.friends.players', { count: state.players.length })}</h2>
            <Players state={state} />
            <div className="game-result__actions">
              {startButton}
              {leaveButton}
            </div>
            {isHost && !canStart && <p>{t('games.friends.needTwo')}</p>}
          </div>
        </GlassCard>
      )}
      {state.question && (
        <GlassCard className="room">
          <RoomQuestion
            key={`${state.round}-${state.questionIndex}`}
            onAnswer={(choice) => answer.mutate({ index: state.questionIndex, choice })}
            pending={answer.isPending ? answer.variables.choice : null}
            state={state}
          />
          <aside className="room__players">
            <Players state={state} />
            {leaveButton}
          </aside>
        </GlassCard>
      )}
      {state.phase === 'finished' && (
        <GlassCard className="game-table">
          <GameResult
            celebrate={state.players.find(({ id }) => id === state.myId)?.points === state.players[0].points}
            missed={state.words?.filter(({ isRight }) => !isRight).map(({ wordId }) => wordId)}
            title={resultTitle(state, t)}
            words={(state.words ?? []).map(({ translation, word, wordId }) => ({
              id: wordId,
              english: word,
              translation,
            }))}
          >
            {startButton}
            {leaveButton}
            <Players state={state} />
          </GameResult>
        </GlassCard>
      )}
    </div>
  )
}

function resultTitle({ myId, players }: RoomState, t: TFunction) {
  const best = players.filter(({ points }) => points === players[0].points)
  if (best.length > 1) return t('games.friends.draw')
  return best[0].id === myId
    ? t('games.friends.youWin')
    : t('games.friends.wins', { name: best[0].username })
}

function Invitation({ code }: { code: string }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const link = `${window.location.origin}/games/friends?code=${code}`
  const isOnlyHere = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      // Without access to the clipboard the link below can still be selected.
      setCopied(false)
    }
  }

  return (
    <div className="lobby__invite">
      <h1>{t('games.friends.invite')}</h1>
      <p aria-label={t('games.friends.code', { code: [...code].join(' ') })} className="lobby__code">{code}</p>
      <p className="lobby__link">{link}</p>
      <Button onClick={() => void copy()} variant="secondary">
        {copied ? <Check aria-hidden="true" size={18} /> : <Copy aria-hidden="true" size={18} />}
        {t(copied ? 'games.friends.copied' : 'games.friends.copy')}
      </Button>
      <p>{t(isOnlyHere ? 'games.friends.onlyHere' : 'games.friends.needAccount')}</p>
    </div>
  )
}

function Players({ state }: { state: RoomState }) {
  const { t } = useTranslation()
  const isLobby = state.phase === 'lobby'
  // A player keeps one colour while the order changes.
  const seats = state.players.map(({ id }) => id).sort((a, b) => a - b)
  return (
    <ol className="players">
      {state.players.map((player) => (
        <m.li
          className={cn(!player.isHere && 'is-away')}
          key={player.id}
          layout="position"
          transition={{ damping: 24, stiffness: 240, type: 'spring' }}
        >
          <b>
            {player.username}
            {player.id === state.myId && ` (${t('games.friends.you')})`}
          </b>
          <span>
            {!player.isHere
              ? t('games.friends.away')
              : state.phase === 'question' && player.hasAnswered
                ? t('games.friends.answered')
                : player.lastPoints
                  ? `+${player.lastPoints}`
                  : isLobby && player.id === state.hostId
                    ? t('games.friends.host')
                    : ''}
          </span>
          {!isLobby && <strong><CountUp value={player.points} /></strong>}
          <ScoreBar
            share={isLobby ? 1 : player.points / (state.questionCount * bestPerQuestion)}
            tone={seats.indexOf(player.id)}
          />
        </m.li>
      ))}
    </ol>
  )
}

interface RoomQuestionProps {
  state: RoomState
  /** The choice on its way to the server. */
  pending: number | null
  onAnswer: (choice: number) => void
}

function RoomQuestion({ onAnswer, pending, state }: RoomQuestionProps) {
  const { t } = useTranslation()
  const { answer, choices, myChoice, word } = state.question!
  const chosen = myChoice ?? pending
  const isOpen = state.phase === 'question' && chosen === null

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const choice = ['1', '2', '3', '4'].indexOf(event.key)
    if (isOpen && !event.repeat && choice >= 0 && choice < choices.length) onAnswer(choice)
  })
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event)
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [])

  return (
    <div className="room__question">
      <TimeLeft key={state.phase} msLeft={state.msLeft ?? 0} phaseMs={state.phaseMs ?? 1} quiet={state.phase === 'reveal'} />
      <p className="game-count">
        {t('games.friends.question', { current: state.questionIndex + 1, total: state.questionCount })}
      </p>
      <h2 className="quiz-word" lang="en">{word}</h2>
      <div aria-label={t('review.answerOptions')} className="quiz-answers" role="group">
        {choices.map((choice, index) => (
          <m.button
            {...answerMotion(
              answer === index,
              answer !== null && chosen === index && answer !== index,
            )}
            aria-pressed={chosen === index}
            className={cn(
              answer === index && 'is-right',
              answer !== null && chosen === index && answer !== index && 'is-wrong',
              answer === null && chosen === index && 'is-chosen',
            )}
            disabled={!isOpen}
            key={choice}
            lang="uz"
            onClick={() => onAnswer(index)}
            type="button"
          >
            {choice}
            {answer === index ? (
              <Check aria-hidden="true" size={20} />
            ) : answer !== null && chosen === index ? (
              <X aria-hidden="true" size={20} />
            ) : (
              <kbd aria-hidden="true">{index + 1}</kbd>
            )}
          </m.button>
        ))}
      </div>
      <p className="room__note" role="status">
        {answer !== null
          ? chosen === answer
            ? t('games.friends.right')
            : t('games.friends.answerWas', { answer: choices[answer] })
          : chosen !== null
            ? t('games.friends.waitOthers')
            : ''}
      </p>
    </div>
  )
}

/** Runs on its own from the time that was left when it appeared. */
function TimeLeft({ msLeft, phaseMs, quiet }: { msLeft: number; phaseMs: number; quiet: boolean }) {
  const [style] = useState(
    () => ({ '--from': msLeft / phaseMs, '--ms': `${msLeft}ms` }) as CSSProperties,
  )
  return (
    <div aria-hidden="true" className={cn('time-left', quiet && 'is-quiet')}>
      <i style={style} />
    </div>
  )
}

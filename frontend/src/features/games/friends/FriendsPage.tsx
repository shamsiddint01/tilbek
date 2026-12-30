import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router-dom'
import { PageHeading } from '../../../components/layout/PageHeading'
import { Button } from '../../../components/ui/Button'
import { GlassCard } from '../../../components/ui/GlassCard'
import { Input } from '../../../components/ui/Input'
import { Select } from '../../../components/ui/Select'
import { usePageTitle } from '../../../hooks/usePageTitle'
import { isDemoMode } from '../../../services/demo-mode'
import { createRoom } from '../../../services/rooms'
import { gameLevels } from '../game-words'
import type { GameLevel } from '../game-words'
import { RoomGame } from './RoomGame'
import { SameScreenGame } from './SameScreenGame'
import { errorText } from '../../../lib/error-text'
import { ApiError } from '../../../services/http'
import '../games.css'

const levels = gameLevels.filter((level) => level !== 'mine')

export function FriendsPage() {
  const { t } = useTranslation()
  usePageTitle(t('games.friends.title'))
  const [params, setParams] = useSearchParams()
  const code = params.get('code')?.trim().toUpperCase() ?? ''
  const [names, setNames] = useState<[string, string] | null>(null)
  const [sharedLevel, setSharedLevel] = useState<GameLevel>('a1')

  if (code) return <RoomGame code={code} key={code} onLeave={() => setParams({})} />
  if (names) {
    return <SameScreenGame level={sharedLevel} names={names} onLeave={() => setNames(null)} />
  }

  return (
    <div className="page-stack">
      <Link className="game-back" to="/games">
        <ArrowLeft aria-hidden="true" size={18} />
        {t('games.all')}
      </Link>
      <PageHeading description={t('games.friends.how')} title={t('games.friends.title')} />
      <GlassCard className="friends-start">
        <section aria-labelledby="friends-apart">
          <h2 id="friends-apart">{t('games.friends.apart')}</h2>
          <p>{t('games.friends.apartHint')}</p>
          {isDemoMode() ? (
            <p role="status">{t('games.friends.demo')}</p>
          ) : (
            <OpenOrJoin onRoom={(next) => setParams({ code: next })} />
          )}
        </section>
        <section aria-labelledby="friends-together">
          <h2 id="friends-together">{t('games.friends.together')}</h2>
          <p>{t('games.friends.togetherHint')}</p>
          <SharedForm level={sharedLevel} onLevel={setSharedLevel} onStart={setNames} />
        </section>
      </GlassCard>
    </div>
  )
}

function LevelSelect({ level, onLevel }: { level: GameLevel; onLevel: (level: GameLevel) => void }) {
  const { t } = useTranslation()
  return (
    <Select
      label={t('games.level')}
      onChange={(event) => onLevel(event.target.value as GameLevel)}
      options={levels.map((value) => ({ value, label: value.toUpperCase() }))}
      value={level}
    />
  )
}

function OpenOrJoin({ onRoom }: { onRoom: (code: string) => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [level, setLevel] = useState<GameLevel>('a1')
  const [typed, setTyped] = useState('')
  const open = useMutation({
    mutationFn: () => createRoom(level),
    onSuccess: (room) => {
      queryClient.setQueryData(['game-room', room.code], room)
      onRoom(room.code)
    },
  })

  function join(event: FormEvent) {
    event.preventDefault()
    const code = typed.replace(/\s/g, '').toUpperCase()
    if (code) onRoom(code)
  }

  return (
    <>
      <div className="friends-row">
        <LevelSelect level={level} onLevel={setLevel} />
        <Button loading={open.isPending} onClick={() => open.mutate()}>{t('games.friends.open')}</Button>
      </div>
      {open.isError && <p role="alert">{open.error instanceof ApiError && open.error.status === 409 ? t('games.fewWords') : errorText(open.error)}</p>}
      <form className="friends-row" onSubmit={join}>
        <Input
          autoCapitalize="characters"
          autoComplete="off"
          className="friends-code"
          label={t('games.friends.haveCode')}
          maxLength={8}
          onChange={(event) => setTyped(event.target.value)}
          spellCheck={false}
          value={typed}
        />
        <Button disabled={!typed.trim()} type="submit" variant="secondary">{t('games.friends.join')}</Button>
      </form>
    </>
  )
}

interface SharedFormProps {
  level: GameLevel
  onLevel: (level: GameLevel) => void
  onStart: (names: [string, string]) => void
}

function SharedForm({ level, onLevel, onStart }: SharedFormProps) {
  const { t } = useTranslation()
  const [first, setFirst] = useState('')
  const [second, setSecond] = useState('')
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        onStart([
          first.trim() || t('games.friends.player', { number: 1 }),
          second.trim() || t('games.friends.player', { number: 2 }),
        ])
      }}
    >
      <div className="friends-row">
        <Input
          autoComplete="off"
          label={t('games.friends.name', { number: 1 })}
          maxLength={20}
          onChange={(event) => setFirst(event.target.value)}
          value={first}
        />
        <Input
          autoComplete="off"
          label={t('games.friends.name', { number: 2 })}
          maxLength={20}
          onChange={(event) => setSecond(event.target.value)}
          value={second}
        />
      </div>
      <div className="friends-row">
        <LevelSelect level={level} onLevel={onLevel} />
        <Button type="submit">{t('games.friends.start')}</Button>
      </div>
    </form>
  )
}

import { useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../components/ui/Button'
import { GlassCard } from '../../components/ui/GlassCard'
import { cn } from '../../lib/cn'
import { GameFrame } from './GameFrame'
import { GameResult } from './GameResult'
import type { GameWord } from './game-words'
import type { ReviewWord } from './RoundReview'
import { gridSize, hideWords, lineBetween, spotKey } from './word-search'
import type { Spot } from './word-search'

const wordCount = 6
const fits = (english: string) => /^[a-z]{3,8}$/i.test(english)
const arrows: Record<string, Spot> = {
  ArrowUp: { row: -1, column: 0 },
  ArrowDown: { row: 1, column: 0 },
  ArrowLeft: { row: 0, column: -1 },
  ArrowRight: { row: 0, column: 1 },
}

export function SearchGame() {
  return (
    <GameFrame fits={fits} game="search" wordCount={wordCount}>
      {(words, playAgain) => <SearchBoard onAgain={playAgain} words={words} />}
    </GameFrame>
  )
}

function SearchBoard({ onAgain, words }: { onAgain: () => void; words: GameWord[] }) {
  const { t } = useTranslation()
  const [{ placed, rows }] = useState(() => hideWords(words))
  const [found, setFound] = useState<number[]>([])
  /** Letters of the found words, wherever the learner found them. */
  const [marked, setMarked] = useState<number[]>([])
  /** The word just found, letter by letter, so that its letters light up in order. */
  const [latest, setLatest] = useState<number[]>([])
  const [start, setStart] = useState<Spot | null>(null)
  const [end, setEnd] = useState<Spot | null>(null)
  const [focus, setFocus] = useState<Spot>({ row: 0, column: 0 })
  const [isWrong, setIsWrong] = useState(false)
  const [wrongTries, setWrongTries] = useState(0)
  const [isShown, setIsShown] = useState(false)
  const grid = useRef<HTMLDivElement>(null)
  /** The press that chose the first letter must not end the line on its own. */
  const isFirstPress = useRef(false)

  const isDone = isShown || found.length === words.length
  const line = start ? lineBetween(start, end ?? start).map(spotKey) : []

  function finishLine(last: Spot) {
    if (!start) return
    const spots = lineBetween(start, last)
    const letters = spots.map(({ column, row }) => rows[row][column]).join('')
    const backwards = [...letters].reverse().join('')
    const hit = placed.find(
      (word) => !found.includes(word.id) && (word.letters === letters || word.letters === backwards),
    )
    if (hit) {
      setFound([...found, hit.id])
      setMarked([...marked, ...spots.map(spotKey)])
      setLatest(spots.map(spotKey))
    }
    if (!hit) setWrongTries(wrongTries + 1)
    setIsWrong(!hit)
    setStart(null)
    setEnd(null)
  }

  function choose(spot: Spot) {
    if (start) {
      finishLine(spot)
    } else {
      setIsWrong(false)
      setStart(spot)
    }
  }

  function spotUnder(event: PointerEvent): Spot | null {
    const cell = document
      .elementFromPoint(event.clientX, event.clientY)
      ?.closest<HTMLElement>('[data-spot]')
    if (!cell || !grid.current?.contains(cell)) return null
    const key = Number(cell.dataset.spot)
    return { row: Math.floor(key / gridSize), column: key % gridSize }
  }

  function press(event: PointerEvent) {
    const spot = spotUnder(event)
    if (!spot || event.button !== 0) return
    isFirstPress.current = !start
    if (!start) {
      setIsWrong(false)
      setStart(spot)
    }
    setEnd(spot)
  }

  function move(event: PointerEvent) {
    if (start && event.buttons > 0) setEnd(spotUnder(event) ?? end)
  }

  function release(event: PointerEvent) {
    if (!start) return
    const spot = spotUnder(event) ?? end
    if (!spot) return
    // A tap on the first letter waits for a tap on the last one.
    if (isFirstPress.current && spotKey(spot) === spotKey(start)) return
    if (!isFirstPress.current && spotKey(spot) === spotKey(start)) {
      setStart(null)
      setEnd(null)
      return
    }
    finishLine(spot)
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      choose(focus)
      return
    }
    if (event.key === 'Escape') {
      setStart(null)
      setEnd(null)
      return
    }
    const step = arrows[event.key]
    if (!step) return
    event.preventDefault()
    const keep = (value: number) => Math.min(gridSize - 1, Math.max(0, value))
    const next = { row: keep(focus.row + step.row), column: keep(focus.column + step.column) }
    setFocus(next)
    if (start) setEnd(next)
    grid.current?.querySelector<HTMLElement>(`[data-spot="${spotKey(next)}"]`)?.focus()
  }

  return (
    <GlassCard className="game-table">
      {isDone && (
        <GameResult
          celebrate={found.length * 2 >= words.length}
          counts={found.length > 0}
          detail={wrongTries > 0 ? t('games.search.wrongTries', { count: wrongTries }) : undefined}
          missed={words.filter(({ id }) => !found.includes(id)).map(({ id }) => id)}
          onAgain={onAgain}
          title={t('games.search.done', { count: found.length, total: words.length })}
          words={words.map((word): ReviewWord => ({
            ...word,
            outcome: found.includes(word.id) ? 'right' : 'wrong',
          }))}
        />
      )}
      <div className="search">
        <div
          aria-label={t('games.search.grid')}
          className="search__grid"
          onKeyDown={isDone ? undefined : onKeyDown}
          onPointerCancel={() => {
            setStart(null)
            setEnd(null)
          }}
          onPointerDown={isDone ? undefined : press}
          onPointerMove={isDone ? undefined : move}
          onPointerUp={isDone ? undefined : release}
          ref={grid}
          role="group"
        >
          {rows.map((letters, row) =>
            letters.map((letter, column) => {
              const key = spotKey({ row, column })
              const isHidden =
                isShown && placed.some(({ id, spots }) => !found.includes(id) && spots.some((spot) => spotKey(spot) === key))
              return (
                <button
                  aria-label={t('games.search.letter', { letter, row: row + 1, column: column + 1 })}
                  aria-pressed={line.includes(key)}
                  className={cn(
                    marked.includes(key) && 'is-found',
                    isHidden && 'is-hidden',
                    line.includes(key) && 'is-line',
                  )}
                  data-spot={key}
                  key={key}
                  style={{ '--index': Math.max(0, latest.indexOf(key)), '--wave': row + column } as CSSProperties}
                  onFocus={() => setFocus({ row, column })}
                  tabIndex={!isDone && key === spotKey(focus) ? 0 : -1}
                  type="button"
                >
                  {letter}
                </button>
              )
            }),
          )}
        </div>
        {!isDone && (
          <div className="search__side">
            <h2>{t('games.search.find')}</h2>
            <ul>
              {words.map(({ english, id, translation }) => {
                const isFound = found.includes(id)
                return (
                  <li className={cn(isFound && 'is-found')} key={id}>
                    <span>{translation}</span>
                    <b lang={isFound ? 'en' : undefined}>
                      {isFound ? english : t('games.search.length', { count: english.length })}
                    </b>
                  </li>
                )
              })}
            </ul>
            <p role="status">
              {isWrong
                ? t('games.search.wrong')
                : start && !end
                  ? t('games.search.last')
                  : t('games.search.count', { count: found.length, total: words.length })}
            </p>
            <Button onClick={() => setIsShown(true)} variant="secondary">
              {t('games.search.show')}
            </Button>
          </div>
        )}
      </div>
    </GlassCard>
  )
}

import { LayoutGroup } from 'motion/react'
import * as m from 'motion/react-m'
import { useEffect, useEffectEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Burst } from '../../components/motion/Burst'
import { WordPicture } from '../../components/words/WordCloth'
import { Button } from '../../components/ui/Button'
import { GlassCard } from '../../components/ui/GlassCard'
import { cn } from '../../lib/cn'
import { GameFrame } from './GameFrame'
import { GameResult } from './GameResult'
import { shuffle } from './game-words'
import type { GameWord } from './game-words'
import type { ReviewWord } from './RoundReview'

const wordCount = 8
const flight = { damping: 26, stiffness: 420, type: 'spring' } as const
const fits = (english: string) => /^[a-z]{3,10}$/i.test(english)

export function LettersGame() {
  return (
    <GameFrame fits={fits} game="letters" wordCount={wordCount}>
      {(words, playAgain) => <LettersRound onAgain={playAgain} words={words} />}
    </GameFrame>
  )
}

function LettersRound({ onAgain, words }: { onAgain: () => void; words: GameWord[] }) {
  const { t } = useTranslation()
  const [index, setIndex] = useState(0)
  const [helped, setHelped] = useState<number[]>([])
  const [shown, setShown] = useState<number[]>([])
  /** Wrong spellings, by word. */
  const [wrong, setWrong] = useState<Record<number, string[]>>({})
  const missed = words.map(({ id }) => id).filter((id) => helped.includes(id) || shown.includes(id))

  if (index === words.length) {
    return (
      <GlassCard className="game-table">
        <GameResult
          celebrate={missed.length * 2 <= words.length}
          counts={missed.length < words.length}
          missed={missed}
          onAgain={onAgain}
          title={t('games.letters.done', { count: words.length - missed.length, total: words.length })}
          words={words.map((word): ReviewWord => ({
            ...word,
            given: wrong[word.id],
            hint: helped.includes(word.id),
            outcome: shown.includes(word.id)
              ? 'wrong'
              : helped.includes(word.id) || wrong[word.id] ? 'helped' : 'right',
          }))}
        />
      </GlassCard>
    )
  }

  const word = words[index]
  return (
    <GlassCard className="game-table">
      <p className="game-count">
        {t('games.letters.count', { current: index + 1, total: words.length })}
      </p>
      <LettersWord
        key={word.id}
        onHelp={() => setHelped((ids) => (ids.includes(word.id) ? ids : [...ids, word.id]))}
        onNext={() => setIndex(index + 1)}
        onShow={() => setShown((ids) => [...ids, word.id])}
        onWrong={(spelling) =>
          setWrong((all) => {
            const tried = all[word.id] ?? []
            return tried.includes(spelling) ? all : { ...all, [word.id]: [...tried, spelling] }
          })
        }
        word={word}
      />
    </GlassCard>
  )
}

function mix(answer: string) {
  const letters = [...answer]
  let mixed = shuffle(letters)
  // "add" and "eye" have few orders, but any word here has more than one.
  for (let tries = 0; tries < 20 && mixed.join('') === answer; tries += 1) mixed = shuffle(letters)
  return mixed
}

interface LettersWordProps {
  word: GameWord
  onHelp: () => void
  onShow: () => void
  onWrong: (spelling: string) => void
  onNext: () => void
}

function LettersWord({ onHelp, onNext, onShow, onWrong, word }: LettersWordProps) {
  const { t } = useTranslation()
  const answer = word.english.toLowerCase()
  const [tiles] = useState(() => mix(answer))
  /** Tiles in the order they were put down. */
  const [picked, setPicked] = useState<number[]>([])
  const [isShown, setIsShown] = useState(false)

  const typed = picked.map((tile) => tiles[tile]).join('')
  const isFull = picked.length === answer.length
  const isRight = typed === answer
  const isOver = isRight || isShown

  function put(tile: number) {
    if (isOver || isFull || picked.includes(tile)) return
    setPicked([...picked, tile])
    const spelling = typed + tiles[tile]
    if (spelling.length === answer.length && spelling !== answer) onWrong(spelling)
  }

  /** Keeps the right start of the word and adds its next letter. */
  function helpWithLetter() {
    let start = 0
    while (start < typed.length && typed[start] === answer[start]) start += 1
    const kept = picked.slice(0, start)
    const next = tiles.findIndex((letter, tile) => letter === answer[start] && !kept.includes(tile))
    setPicked([...kept, next])
    onHelp()
  }

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (isOver || event.ctrlKey || event.metaKey || event.altKey) return
    if (event.target instanceof Element && event.target.closest('input, select, textarea')) return
    if (event.key === 'Backspace') {
      event.preventDefault()
      setPicked(picked.slice(0, -1))
      return
    }
    const tile = tiles.findIndex(
      (letter, position) => letter === event.key.toLowerCase() && !picked.includes(position),
    )
    if (tile >= 0) put(tile)
  })

  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event)
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [])

  return (
    <div className="letters">
      <div className="letters__clue">
        <WordPicture word={word.english} />
        <h2>{word.translation}</h2>
      </div>
      <LayoutGroup id={`word-${word.id}`}>
        <m.div
          animate={{ x: isFull && !isRight ? [0, -10, 9, -6, 4, 0] : 0 }}
          aria-label={t('games.letters.yourWord')}
          className={cn('letters__slots', isRight && 'is-right', isFull && !isRight && 'is-wrong')}
          role="group"
          transition={{ delay: 0.25, duration: 0.4 }}
        >
          {[...answer].map((letter, slot) => (
            <m.span
              animate={{ y: isRight ? [0, -20, 0] : 0 }}
              className="letters__slot"
              key={slot}
              transition={{ delay: isRight ? 0.25 + slot * 0.06 : 0, duration: 0.4 }}
            >
              {isShown ? (
                <span className="letter-tile">{letter}</span>
              ) : picked[slot] !== undefined && (
                <m.button
                  aria-label={t('games.letters.remove', { letter: tiles[picked[slot]] })}
                  className="letter-tile"
                  disabled={isOver}
                  key={picked[slot]}
                  layoutId={`tile-${picked[slot]}`}
                  onClick={() => setPicked(picked.filter((_, place) => place !== slot))}
                  transition={flight}
                  type="button"
                >
                  {tiles[picked[slot]]}
                </m.button>
              )}
            </m.span>
          ))}
          {isRight && <Burst delay={0.3} />}
        </m.div>
        {!isOver && (
          <div aria-label={t('games.letters.tiles')} className="letters__tiles" role="group">
            {tiles.map((letter, tile) => (
              <span className="letters__place" key={tile}>
                {!picked.includes(tile) && (
                  <m.button
                    className="letter-tile"
                    lang="en"
                    layoutId={`tile-${tile}`}
                    onClick={() => put(tile)}
                    transition={flight}
                    type="button"
                    whileHover={{ y: -4 }}
                    whileTap={{ scale: 0.9 }}
                  >
                    {letter}
                  </m.button>
                )}
              </span>
            ))}
          </div>
        )}
      </LayoutGroup>
      <div className="game-foot">
        <p role="status">
          {isRight
            ? t('games.letters.right', { word: word.english })
            : isShown
              ? t('games.letters.answer', { word: word.english })
              : isFull
                ? t('games.letters.wrong')
                : ''}
        </p>
        <div>
          {isOver ? (
            <Button autoFocus onClick={onNext}>{t('games.next')}</Button>
          ) : (
            <>
              <Button onClick={helpWithLetter} variant="secondary">{t('games.letters.hint')}</Button>
              <Button
                onClick={() => {
                  setIsShown(true)
                  onShow()
                }}
                variant="ghost"
              >
                {t('games.letters.skip')}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

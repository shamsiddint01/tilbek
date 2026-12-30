import * as m from 'motion/react-m'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Burst } from '../../components/motion/Burst'
import { WordPicture } from '../../components/words/WordCloth'
import { GlassCard } from '../../components/ui/GlassCard'
import { cn } from '../../lib/cn'
import { GameFrame } from './GameFrame'
import { GameResult } from './GameResult'
import { shuffle } from './game-words'
import type { GameWord } from './game-words'
import type { ReviewWord } from './RoundReview'

const pairCount = 6
const lookMs = 1200
/** The last pair is seen before the result takes its place. */
const lastPairMs = 1000
const fits = (english: string) => english.length <= 14

export function PairsGame() {
  return (
    <GameFrame fits={fits} game="pairs" wordCount={pairCount}>
      {(words, playAgain) => <PairsBoard onAgain={playAgain} words={words} />}
    </GameFrame>
  )
}

function PairsBoard({ onAgain, words }: { onAgain: () => void; words: GameWord[] }) {
  const { t } = useTranslation()
  const [cards] = useState(() =>
    shuffle(
      words.flatMap(({ english, id, translation }) => [
        { wordId: id, isEnglish: true, text: english },
        { wordId: id, isEnglish: false, text: translation },
      ]),
    ),
  )
  const [open, setOpen] = useState<number[]>([])
  const [found, setFound] = useState<number[]>([])
  const [moves, setMoves] = useState(0)
  /** Cards that were wrongly turned over with the first one, by the word of the first one. */
  const [wrong, setWrong] = useState<Record<number, string[]>>({})

  // Two cards that do not match stay open for a moment.
  useEffect(() => {
    if (open.length < 2) return
    const timer = window.setTimeout(() => setOpen([]), lookMs)
    return () => window.clearTimeout(timer)
  }, [open])

  function turn(index: number) {
    if (open.includes(index) || found.includes(cards[index].wordId)) return
    if (open.length !== 1) {
      setOpen([index])
      return
    }
    setMoves(moves + 1)
    if (cards[open[0]].wordId === cards[index].wordId) {
      setFound([...found, cards[index].wordId])
      setOpen([])
    } else {
      setOpen([open[0], index])
      const { wordId } = cards[open[0]]
      const tried = wrong[wordId] ?? []
      if (!tried.includes(cards[index].text)) {
        setWrong({ ...wrong, [wordId]: [...tried, cards[index].text] })
      }
    }
  }

  const [isDone, setIsDone] = useState(false)
  const isLast = found.length === words.length
  useEffect(() => {
    if (!isLast) return
    const timer = window.setTimeout(() => setIsDone(true), lastPairMs)
    return () => window.clearTimeout(timer)
  }, [isLast])

  return (
    <GlassCard className="game-table">
      {isDone && (
        <GameResult
          accuracy={words.length / moves}
          celebrate
          counts
          detail={t('games.pairs.best', { count: pairCount })}
          onAgain={onAgain}
          title={t('games.pairs.done', { count: moves })}
          words={words.map((word): ReviewWord => ({
            ...word,
            given: wrong[word.id],
            outcome: wrong[word.id] ? 'helped' : 'right',
          }))}
        />
      )}
      {!isDone && (
        <>
          <p className="game-count" role="status">
            {t('games.pairs.count', { found: found.length, total: words.length, moves })}
          </p>
          <ul className="pairs">
            {cards.map(({ isEnglish, text, wordId }, index) => {
              const isFound = found.includes(wordId)
              const isOpen = isFound || open.includes(index)
              const isMiss = open.length === 2 && open.includes(index)
              return (
                <m.li
                  animate={{ rotate: 0, scale: 1 }}
                  initial={{ rotate: index % 2 ? 14 : -14, scale: 0.4 }}
                  key={index}
                  transition={{ damping: 15, delay: index * 0.045, stiffness: 230, type: 'spring' }}
                >
                  <button
                    aria-label={isOpen ? text : t('games.pairs.closed', { number: index + 1 })}
                    className={cn('pair-card', isOpen && 'is-open', isFound && 'is-found')}
                    lang={isOpen && isEnglish ? 'en' : undefined}
                    onClick={() => turn(index)}
                    type="button"
                  >
                    <m.span
                      animate={{
                        rotateY: isOpen ? 180 : 0,
                        scale: isFound ? [1, 1.09, 1] : 1,
                        x: isMiss ? [0, 0, -7, 7, -4, 0] : 0,
                      }}
                      aria-hidden="true"
                      className="pair-card__sides"
                      initial={false}
                      transition={{
                        rotateY: { damping: 19, stiffness: 170, type: 'spring' },
                        scale: { delay: isFound ? 0.3 : 0, duration: 0.4 },
                        x: { delay: isMiss ? 0.35 : 0, duration: 0.4 },
                      }}
                    >
                      <span className="pair-card__back" />
                      <span className="pair-card__face">
                        {isEnglish && <WordPicture word={text} />}
                        <b>{text}</b>
                      </span>
                    </m.span>
                  </button>
                  {isFound && <Burst delay={0.3} />}
                </m.li>
              )
            })}
          </ul>
        </>
      )}
    </GlassCard>
  )
}

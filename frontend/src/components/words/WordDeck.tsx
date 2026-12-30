import * as m from 'motion/react-m'
import { Layers } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '../../lib/cn'
import { WordPicture } from './WordCloth'
import { hasPicture } from './word-pictures'
import './deck.css'

export interface DeckWord {
  id: number
  word: string
  translation?: string
}

const tones = ['indigo', 'saffron', 'turquoise', 'pomegranate']
/** How far or how fast a card must go to count as thrown. */
const throwDistance = 80
const throwSpeed = 450
const throwMs = 550

const place = (index: number, flow: number) => ({
  rotate: (index * 5 - 5) * flow,
  scale: 1 - index * 0.045,
  x: index * 30 * flow,
  y: index * -9,
})

/** Word cards to look through: throw or press the top one and it goes under the others. */
export function WordDeck({ words }: { words: DeckWord[] }) {
  const { i18n, t } = useTranslation()
  /** The stack leans the way the language is read. */
  const flow = i18n.dir() === 'rtl' ? -1 : 1
  const [order, setOrder] = useState(() => words.map(({ id }) => id))
  const [thrown, setThrown] = useState<{ id: number; side: number } | null>(null)
  /** A thrown card stays above the others until it is clear of them. */
  const [flying, setFlying] = useState<number | null>(null)
  useEffect(() => {
    if (flying === null) return
    const timer = window.setTimeout(() => setFlying(null), throwMs * 0.45)
    return () => window.clearTimeout(timer)
  }, [flying])
  // The words can change while the deck is on the page, after a review for example.
  const cards = [
    ...order.flatMap((id) => words.find((word) => word.id === id) ?? []),
    ...words.filter(({ id }) => !order.includes(id)),
  ]

  function throwTop(side: number) {
    if (cards.length < 2) return
    setThrown({ id: cards[0].id, side })
    setFlying(cards[0].id)
    setOrder([...cards.slice(1), cards[0]].map(({ id }) => id))
  }

  return (
    <div className="deck">
      <div aria-hidden="true" className="deck__cards">
        {words.map(({ id, translation, word }, tone) => {
          const index = cards.findIndex((card) => card.id === id)
          const spot = place(index, flow)
          const isThrown = thrown?.id === id && index === cards.length - 1
          const isTop = index === 0
          return (
            <m.div
              animate={
                isThrown
                  ? {
                      ...spot,
                      rotate: [null, thrown.side * 22, spot.rotate],
                      x: [null, thrown.side * 290, spot.x],
                    }
                  : spot
              }
              className={cn('deck__card', `deck__card--${tones[tone % tones.length]}`, isTop && 'is-top')}
              drag={isTop && cards.length > 1 ? 'x' : false}
              dragElastic={0.9}
              dragSnapToOrigin
              initial={{ rotate: 24, x: 60, y: -560 }}
              key={id}
              onDragEnd={(_, { offset, velocity }) => {
                if (Math.abs(offset.x) > throwDistance || Math.abs(velocity.x) > throwSpeed) {
                  throwTop(Math.sign(offset.x) || 1)
                }
              }}
              onTap={isTop ? () => throwTop(1) : undefined}
              // Motion makes a pressable card a keyboard stop; the button below does its work.
              tabIndex={-1}
              style={{ zIndex: flying === id ? cards.length + 1 : cards.length - index }}
              transition={
                isThrown
                  ? { duration: throwMs / 1000, ease: 'easeInOut' }
                  : {
                      damping: 19,
                      delay: thrown ? 0 : (words.length - index) * 0.09,
                      stiffness: 190,
                      type: 'spring',
                    }
              }
              whileDrag={{ cursor: 'grabbing', scale: 1.04 }}
              whileHover={isTop ? { rotate: 0, y: -8 } : undefined}
            >
              {hasPicture(word) && <WordPicture word={word} />}
              <span className="deck__text">
                <b className={cn(word.length > 8 && 'is-long')} lang="en">{word}</b>
                {translation && <span lang="uz">{translation}</span>}
              </span>
            </m.div>
          )
        })}
      </div>
      {cards.length > 1 && (
        <button className="deck__next" onClick={() => throwTop(1)} type="button">
          <Layers aria-hidden="true" size={18} />
          {t('atlas.nextCard')}
        </button>
      )}
    </div>
  )
}

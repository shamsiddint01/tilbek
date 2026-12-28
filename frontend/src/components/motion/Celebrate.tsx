import { useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { useState } from 'react'
import { flakeShapes } from '../snow/flakes'
import { useWinter } from '../snow/snow'
import './motion.css'

const pieceCount = 34
const colours = ['indigo', 'saffron', 'turquoise', 'pomegranate']

/** Pieces of colour thrown up once behind a good result; in winter half of them are snowflakes. */
export function Celebrate() {
  const isStill = useReducedMotion()
  const isWinter = useWinter()
  const [pieces] = useState(() =>
    Array.from({ length: pieceCount }, (_, index) => ({
      colour: colours[index % colours.length],
      height: 90 + Math.random() * 190,
      left: 4 + (index / pieceCount) * 92,
      size: 10 + Math.random() * 14,
      time: 1.5 + Math.random() * 1.1,
      turn: (Math.random() - 0.5) * 900,
      x: (Math.random() - 0.5) * 260,
    })),
  )
  if (isStill) return null
  return (
    <span aria-hidden="true" className="celebrate">
      {pieces.map(({ colour, height, left, size, time, turn, x }, index) => {
        const isFlake = isWinter && index % 2 === 1
        return (
          <m.i
            animate={{ opacity: [1, 1, 0], rotate: turn, x, y: [0, -height, 420] }}
            className={isFlake ? 'celebrate__flake' : `celebrate__${colour}`}
            initial={{ opacity: 0 }}
            key={index}
            style={{ height: isFlake ? size * 1.3 : size, left: `${left}%`, width: size * (isFlake ? 1.3 : 0.66) }}
            transition={{
              delay: 0.1 + (index % 5) * 0.04,
              duration: time,
              opacity: { duration: time, times: [0, 0.7, 1] },
              y: { duration: time, ease: ['easeOut', 'easeIn'], times: [0, 0.32, 1] },
            }}
          >
            {isFlake && (
              <svg viewBox="0 0 9 9">
                <path d={flakeShapes[index % 3]} />
              </svg>
            )}
          </m.i>
        )
      })}
    </span>
  )
}

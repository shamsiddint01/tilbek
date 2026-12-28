import { useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useWinter } from './snow'
import './snow.css'

/** The balls roll in one after another, the biggest first. */
const roll = (order: number) => ({
  animate: { rotate: 0, x: 0, y: 0 },
  initial: { rotate: -420, x: -230, y: 0 },
  transition: { delay: 0.7 + order * 0.45, duration: 0.8, ease: 'easeOut' },
}) as const

const pop = (delay: number) => ({
  animate: { scale: 1 },
  initial: { scale: 0 },
  transition: { damping: 11, delay, stiffness: 320, type: 'spring' },
}) as const

const splash = Array.from({ length: 9 }, (_, index) => {
  const angle = (index / 9) * Math.PI * 2
  return { x: Math.cos(angle) * (34 + (index % 3) * 14), y: Math.sin(angle) * (30 + (index % 2) * 16) }
})

const flight = 0.6

/** At the cards: beside the snowman, or above it where the page is narrow. */
const aim = () =>
  window.matchMedia('(max-width: 1000px)').matches ? { x: -120, y: -300 } : { x: 250, y: -150 }

/** Winter only. It builds itself, and throws a snowball when it is pressed. */
export function Snowman() {
  const { t } = useTranslation()
  const isWinter = useWinter()
  const isStill = useReducedMotion()
  const [throws, setThrows] = useState(0)
  const [target, setTarget] = useState(aim)
  if (!isWinter || isStill) return null

  return (
    <div className="snowman">
      <m.button
        animate={throws > 0 ? { scaleY: [1, 0.86, 1.06, 1], y: [0, 0, -12, 0] } : undefined}
        aria-label={t('habit.snowball')}
        key={`body-${throws}`}
        onClick={() => {
          setTarget(aim())
          setThrows(throws + 1)
        }}
        transition={{ duration: 0.45 }}
        type="button"
        whileHover={{ rotate: -4 }}
      >
        <svg aria-hidden="true" viewBox="0 0 100 124">
          <ellipse className="snowman__ground" cx="50" cy="118" rx="44" ry="6" />
          <m.g {...(throws ? {} : roll(0))}>
            <circle className="snowman__ball" cx="50" cy="91" r="27" />
            <path className="snowman__shade" d="M28 106a27 27 0 0 0 46-3 30 30 0 0 1-46 3Z" />
          </m.g>
          <m.g {...(throws ? {} : roll(1))}>
            <circle className="snowman__ball" cx="50" cy="55" r="20" />
          </m.g>
          <m.g {...(throws ? {} : roll(2))}>
            <circle className="snowman__ball" cx="50" cy="27" r="14.5" />
          </m.g>
          <m.g {...(throws ? {} : pop(2.35))}>
            <path className="snowman__arm" d="M32 52 14 42M20 45l-3-8" />
            <m.path
              animate={throws ? { rotate: [0, -70, 25, 0] } : { rotate: 0 }}
              className="snowman__arm"
              d="M68 52 86 40M80 44l7 2"
              style={{ originX: 0, originY: 1 }}
              transition={{ duration: 0.45 }}
            />
          </m.g>
          <m.g {...(throws ? {} : pop(2.5))}>
            <circle cx="45" cy="24" r="1.9" />
            <circle cx="55" cy="24" r="1.9" />
            <path className="snowman__nose" d="M49 27 68 31 49 32Z" />
            <circle cx="50" cy="51" r="2" />
            <circle cx="50" cy="60" r="2" />
          </m.g>
          <m.path
            {...(throws ? {} : pop(2.65))}
            className="snowman__scarf"
            d="M36 36q14 9 28 0l2 6q-7 5-14 5l3 15-8 1-2-16q-6-1-11-5Z"
          />
        </svg>
      </m.button>
      {throws > 0 && (
        <span aria-hidden="true" className="snowball" key={throws}>
          <m.i
            animate={{ opacity: [1, 1, 0], x: target.x, y: [0, target.y - 50, target.y] }}
            transition={{
              delay: 0.12,
              duration: flight,
              ease: 'linear',
              opacity: { delay: 0.12, duration: flight, times: [0, 0.97, 1] },
              y: { delay: 0.12, duration: flight, ease: ['easeOut', 'easeIn'], times: [0, 0.6, 1] },
            }}
          />
          <span className="snowball__splash" style={{ left: target.x + 8, top: target.y + 8 }}>
            {splash.map(({ x, y }, index) => (
              <m.b
                animate={{ opacity: [0, 1, 0], x, y }}
                initial={{ opacity: 0, x: 0, y: 0 }}
                key={index}
                transition={{
                  delay: 0.12 + flight,
                  duration: 0.55,
                  ease: 'easeOut',
                  opacity: { delay: 0.12 + flight, duration: 0.55, times: [0, 0.05, 1] },
                }}
              />
            ))}
          </span>
        </span>
      )}
    </div>
  )
}

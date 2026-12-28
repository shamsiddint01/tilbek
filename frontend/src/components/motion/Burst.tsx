import { useReducedMotion } from 'motion/react'
import * as m from 'motion/react-m'
import './motion.css'

const colours = ['indigo', 'saffron', 'turquoise', 'pomegranate']
const sparks = Array.from({ length: 12 }, (_, index) => {
  const angle = (index / 12) * Math.PI * 2
  const reach = index % 2 ? 58 : 84
  return { angle, x: Math.cos(angle) * reach, y: Math.sin(angle) * reach }
})

/** Sparks around a right answer. The parent needs a `position`. */
export function Burst({ delay = 0 }: { delay?: number }) {
  if (useReducedMotion()) return null
  return (
    <span aria-hidden="true" className="burst">
      {sparks.map(({ angle, x, y }, index) => (
        <m.i
          animate={{ opacity: [0, 1, 0], scale: [0.4, 1, 0.5], x, y }}
          className={`burst__${colours[index % colours.length]}`}
          initial={{ opacity: 0, rotate: (angle * 180) / Math.PI, x: x * 0.3, y: y * 0.3 }}
          key={index}
          transition={{ delay, duration: 0.65, ease: 'easeOut' }}
        />
      ))}
    </span>
  )
}

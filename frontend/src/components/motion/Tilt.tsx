import { useMotionValue, useSpring } from 'motion/react'
import * as m from 'motion/react-m'
import type { PointerEvent, ReactNode } from 'react'

const spring = { damping: 16, stiffness: 180 }
const most = 13

/** Leans towards the pointer, like a card held in the hand. */
export function Tilt({ children, className }: { children: ReactNode; className?: string }) {
  const rotateX = useSpring(useMotionValue(0), spring)
  const rotateY = useSpring(useMotionValue(0), spring)

  function lean(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse') return
    const box = event.currentTarget.getBoundingClientRect()
    rotateY.set(((event.clientX - box.left) / box.width - 0.5) * 2 * most)
    rotateX.set(((event.clientY - box.top) / box.height - 0.5) * -2 * most)
  }

  return (
    <m.div
      className={className}
      onPointerLeave={() => {
        rotateX.set(0)
        rotateY.set(0)
      }}
      onPointerMove={lean}
      style={{ rotateX, rotateY, transformPerspective: 700 }}
    >
      {children}
    </m.div>
  )
}

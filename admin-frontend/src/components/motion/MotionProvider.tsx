import { domMax, LazyMotion, MotionConfig } from 'motion/react'
import type { PropsWithChildren } from 'react'

/** Animations for the whole site. People who ask for less motion get none. */
export function MotionProvider({ children }: PropsWithChildren) {
  return (
    <LazyMotion features={domMax} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  )
}

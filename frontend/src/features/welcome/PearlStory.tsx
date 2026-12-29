import { useReducedMotion } from 'motion/react'
import { useCallback, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import ringDark from '../../assets/pearl/ring-dark.webp'
import ringLight from '../../assets/pearl/ring-light.webp'
import { useTheme } from '../../theme/theme'
import { PearlStage } from './pearl/PearlStage'

const steps = ['choose', 'find', 'repeat'] as const

/** Someone who saves data, or whose browser cannot draw 3D, gets a picture. */
function canMove() {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } }
  return !connection?.saveData && 'WebGL2RenderingContext' in window
}

/** The first screen and the three steps, told by one pearl while the page scrolls. */
export function PearlStory({ children }: { children: ReactNode }) {
  const { i18n, t } = useTranslation()
  const story = useRef<HTMLElement>(null)
  const wantsCalm = useReducedMotion()
  const [isAble, setIsAble] = useState(canMove)
  const isDark = useTheme() === 'dark'
  const isStill = wantsCalm || !isAble
  const fail = useCallback(() => setIsAble(false), [])

  return (
    <section className="story" data-still={isStill} ref={story}>
      {isStill ? null : <PearlStage key={i18n.dir()} onFail={fail} story={story} />}
      <div className="story__panel" data-panel>
        <div className="story__text">{children}</div>
        {isStill ? null : <p className="story__hint">{t('welcome.cardHint')}</p>}
        {isStill ? (
          <img alt="" className="story__still" height="700" src={isDark ? ringDark : ringLight} width="960" />
        ) : null}
      </div>
      <h2 className="story__title">{t('welcome.stepsTitle')}</h2>
      <div className="story__steps">{steps.map((step, index) => (
        <div className="story__panel" data-panel id={index === 0 ? 'steps' : undefined} key={step}>
          <div className="story__text">
            <b aria-hidden="true">{index + 1}</b>
            <h3>{t(`welcome.steps.${step}.title`)}</h3>
            <p>{t(`welcome.steps.${step}.text`)}</p>
          </div>
        </div>
      ))}</div>
    </section>
  )
}

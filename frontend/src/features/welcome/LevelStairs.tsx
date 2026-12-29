import * as m from 'motion/react-m'
import { useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '../../lib/cn'

/** Three words of every level, as they stand in the dictionary. */
const levels = [
  { level: 'A1', words: [['friend', 'do‘st'], ['bridge', 'ko‘prik'], ['airport', 'aeroport']] },
  { level: 'A2', words: [['diary', 'kundalik'], ['ability', 'qobiliyat'], ['creativity', 'ijodkorlik']] },
  { level: 'B1', words: [['balance', 'muvozanat'], ['discovery', 'kashfiyot'], ['bold', 'jasur']] },
  { level: 'B2', words: [['dawn', 'tong'], ['blossom', 'gullash'], ['fate', 'taqdir']] },
  { level: 'C1', words: [['bliss', 'baxt'], ['durable', 'bardoshli'], ['effortless', 'osonlikcha']] },
  { level: 'C2', words: [['conundrum', 'jumboq'], ['impeccable', 'benuqson'], ['cryptic', 'sirli']] },
] as const

const spring = { damping: 20, stiffness: 140, type: 'spring' } as const

/** The levels as a staircase. A pressed step shows words from it. */
export function LevelStairs() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(0)
  const { level, words } = levels[open]

  return (
    <div className="stairs">
      <m.div
        aria-label={t('welcome.levels')}
        className="stairs__steps"
        initial="rest"
        role="group"
        transition={{ staggerChildren: 0.07 }}
        viewport={{ amount: 0.4, once: true }}
        whileInView="play"
      >
        {levels.map((step, index) => (
          <button
            aria-pressed={index === open}
            className={cn(index === open && 'is-open')}
            key={step.level}
            onClick={() => setOpen(index)}
            style={{ '--step': index + 1 } as CSSProperties}
            type="button"
          >
            <m.i
              transition={spring}
              variants={{ play: { scale: 1 }, rest: { scale: 0 } }}
            />
            <span>{step.level}</span>
          </button>
        ))}
      </m.div>
      <ul aria-live="polite" className="stairs__words" key={level}>
        {words.map(([word, translation], index) => (
          <m.li
            animate={{ opacity: 1, rotateX: 0 }}
            initial={{ opacity: 0, rotateX: -80 }}
            key={word}
            style={{ transformPerspective: 600 }}
            transition={{ ...spring, delay: index * 0.07 }}
          >
            <strong lang="en">{word}</strong>
            <span lang="uz">{translation}</span>
          </m.li>
        ))}
      </ul>
    </div>
  )
}

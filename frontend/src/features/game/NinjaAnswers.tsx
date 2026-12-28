import { Check, X } from 'lucide-react'
import * as m from 'motion/react-m'
import { useEffect, useEffectEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Burst } from '../../components/motion/Burst'
import { answerMotion } from '../../components/motion/answer-motion'

interface NinjaAnswersProps {
  /** The right answer. Shown only after a choice. */
  answer: string
  choices: readonly string[]
  /** The answer that was chosen, or null while the question is open. */
  chosen: string | null
  onChoose: (choice: string) => void
}

/** Four answers to click, tap, or choose with the 1, 2, 3 and 4 keys. */
export function NinjaAnswers({ answer, choices, chosen, onChoose }: NinjaAnswersProps) {
  const { t } = useTranslation()
  const open = chosen === null

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
    if (event.target instanceof HTMLElement && event.target.closest('input, select, textarea')) return
    // Some keyboards type a sign on the number keys, so the place of the key counts too.
    const number = /^[1-9]$/.test(event.key) ? event.key : event.code.replace('Digit', '')
    const choice = choices[Number(number) - 1]
    if (choice === undefined) return
    event.preventDefault()
    onChoose(choice)
  })
  useEffect(() => {
    if (!open) return
    const listener = (event: KeyboardEvent) => onKey(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [open])

  return (
    <div aria-label={t('game.answerLabel')} className="ninja-answers" role="group">
      {choices.map((choice, index) => {
        const right = !open && choice === answer
        const wrong = chosen === choice && !right
        const { animate, ...motion } = answerMotion(right, wrong)
        return (
          <m.button
            {...motion}
            animate={{ ...animate, opacity: 1, y: 0 }}
            aria-keyshortcuts={String(index + 1)}
            className={right ? 'is-right' : wrong ? 'is-wrong' : undefined}
            disabled={!open}
            initial={{ opacity: 0, y: 26 + index * 10 }}
            key={choice}
            onClick={() => onChoose(choice)}
            type="button"
          >
            <kbd>
              {right ? (
                <Check aria-hidden="true" size={24} strokeWidth={3} />
              ) : wrong ? (
                <X aria-hidden="true" size={24} strokeWidth={3} />
              ) : (
                index + 1
              )}
            </kbd>
            <span lang="en">{choice}</span>
            {right && chosen === choice && <Burst />}
          </m.button>
        )
      })}
    </div>
  )
}

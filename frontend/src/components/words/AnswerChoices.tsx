import { Check, X } from 'lucide-react'
import * as m from 'motion/react-m'
import { useEffect, useEffectEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { answerMotion } from '../motion/answer-motion'

interface AnswerChoicesProps {
  choices: string[]
  /** The answer that was chosen, or null while the question is open. */
  chosen: string | null
  /** The right answer. Shown only after a choice. */
  answer: string
  disabled?: boolean
  /** The language of the answers. */
  lang?: string
  /** Lets the number keys choose, and shows them on the buttons. */
  keys?: boolean
  onChoose: (choice: string) => void
}

/** Translations to choose from. The first choice is final. */
export function AnswerChoices({
  answer,
  choices,
  chosen,
  disabled = false,
  keys = false,
  lang = 'uz',
  onChoose,
}: AnswerChoicesProps) {
  const { t } = useTranslation()
  const open = chosen === null && !disabled

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return
    if (event.target instanceof HTMLElement && event.target.closest('input, select, textarea')) return
    const choice = /^[1-9]$/.test(event.key) ? choices[Number(event.key) - 1] : undefined
    if (choice !== undefined) onChoose(choice)
  })
  useEffect(() => {
    if (!keys || !open) return
    const listener = (event: KeyboardEvent) => onKey(event)
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [keys, open])

  return (
    <div aria-label={t('review.answerOptions')} className="quiz-answers" role="group">
      {choices.map((choice, index) => {
        const right = chosen !== null && choice === answer
        const wrong = chosen === choice && !right
        return (
          <m.button
            {...answerMotion(right, wrong)}
            className={right ? 'is-right' : wrong ? 'is-wrong' : undefined}
            disabled={!open}
            key={choice}
            lang={lang}
            onClick={() => onChoose(choice)}
            type="button"
          >
            {choice}
            {right ? (
              <Check aria-hidden="true" size={20} />
            ) : wrong ? (
              <X aria-hidden="true" size={20} />
            ) : (
              keys && open && <kbd aria-hidden="true">{index + 1}</kbd>
            )}
          </m.button>
        )
      })}
    </div>
  )
}

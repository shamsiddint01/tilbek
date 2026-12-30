import { Mic, Square, Volume2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../components/ui/Button'
import { cn } from '../../lib/cn'
import { canSpeak, speak } from '../../lib/speech'
import type { PracticeItem, PracticeKind } from './practice-items'
import { checkBest } from './score'
import type { Checked } from './score'
import { useRecognition } from './use-recognition'
import { MarkedText, Verdict } from './Verdict'

interface PracticeItemProps {
  item: PracticeItem
  kind: PracticeKind
  onDone: (answer: Checked | null) => void
}

/** The learner reads the text aloud, as often as they like. The best reading counts. */
export function SpeakingItem({ item, kind, onDone }: PracticeItemProps) {
  const { t } = useTranslation()
  const [checked, setChecked] = useState<Checked | null>(null)
  const [best, setBest] = useState<Checked | null>(null)
  const { draft, isListening, problem, start, stop } = useRecognition((guesses) => {
    const result = checkBest(item.text, guesses)
    setChecked(result)
    setBest((earlier) => (earlier && earlier.score >= result.score ? earlier : result))
  })
  useEffect(() => () => window.speechSynthesis?.cancel(), [])

  function read() {
    setChecked(null)
    start()
  }

  return (
    <div className="practice">
      <div>
        {checked ? (
          <MarkedText checked={checked} />
        ) : (
          <p className="practice-text" dir="ltr" lang="en">{item.text}</p>
        )}
        {kind === 'words' && <p className="practice-meaning" lang="uz">{item.translation}</p>}
      </div>

      <div className="practice-mic">
        <button
          aria-label={isListening ? t('practice.stop') : checked ? t('practice.again') : t('practice.read')}
          className={cn('listening__play', isListening && 'is-listening')}
          onClick={isListening ? stop : read}
          type="button"
        >
          {isListening
            ? <Square aria-hidden="true" fill="currentColor" size={40} />
            : <Mic aria-hidden="true" size={56} strokeWidth={1.8} />}
        </button>
        <div>
          {checked ? (
            <Verdict checked={checked} givenLabel={t('practice.heard')} />
          ) : isListening ? (
            <>
              <p className="practice-lead" role="status">{t('practice.listeningNow')}</p>
              <p className="practice-draft" dir="ltr" lang="en">{draft}</p>
            </>
          ) : (
            <>
              {problem ? (
                <p className="practice-problem" role="alert">{t(`practice.problem.${problem}`)}</p>
              ) : (
                <p className="practice-lead">{t('practice.pressMic')}</p>
              )}
              <p className="listening__note">{t('practice.privacy')}</p>
            </>
          )}
        </div>
      </div>

      <div className="game-foot">
        <div>
          {canSpeak && (
            <Button disabled={isListening} onClick={() => speak(item.text)} type="button" variant="secondary">
              <Volume2 aria-hidden="true" size={18} />
              {t('practice.hear')}
            </Button>
          )}
        </div>
        <div>
          {checked ? (
            <>
              <Button onClick={read} type="button" variant="secondary">{t('practice.again')}</Button>
              <Button onClick={() => onDone(best)} type="button">{t('practice.next')}</Button>
            </>
          ) : (
            <Button disabled={isListening} onClick={() => onDone(best)} type="button" variant="ghost">
              {t('practice.skip')}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

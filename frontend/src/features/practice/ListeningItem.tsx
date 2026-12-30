import { Gauge, Volume2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../components/ui/Button'
import { speak, useEnglishVoice } from '../../lib/speech'
import type { PracticeItem, PracticeKind } from './practice-items'
import { check } from './score'
import type { Checked } from './score'
import { MarkedText, Verdict } from './Verdict'

interface ListeningItemProps {
  item: PracticeItem
  kind: PracticeKind
  onDone: (answer: Checked | null) => void
}

/** The learner hears the text, as often as they like, and writes it down once. */
export function ListeningItem({ item, kind, onDone }: ListeningItemProps) {
  const { t } = useTranslation()
  const hasVoice = useEnglishVoice()
  const [typed, setTyped] = useState('')
  const [checked, setChecked] = useState<Checked | null>(null)
  const [plays, setPlays] = useState(0)

  useEffect(() => {
    speak(item.text)
    return () => window.speechSynthesis?.cancel()
  }, [item.text])

  function play(rate?: number) {
    setPlays((count) => count + 1)
    speak(item.text, { rate })
  }

  // In a sentence the other words tell "see" from "sea"; alone nobody can hear it.
  const give = (value: string) => setChecked(check(item.text, value.trim(), kind === 'words'))

  return (
    <div className="practice">
      <div className="listening__sound">
        <button
          aria-label={t('practice.hear')}
          className="listening__play"
          onClick={() => play()}
          type="button"
        >
          <Volume2 aria-hidden="true" key={plays} size={56} strokeWidth={1.8} />
        </button>
        <div>
          <Button onClick={() => play(0.6)} type="button" variant="secondary">
            <Gauge aria-hidden="true" size={18} />
            {t('games.listening.slow')}
          </Button>
          {!hasVoice && <p className="listening__note">{t('games.listening.noVoice')}</p>}
        </div>
      </div>

      {checked ? (
        <>
          <div>
            <MarkedText checked={checked} />
            {kind === 'words' && <p className="practice-meaning" lang="uz">{item.translation}</p>}
          </div>
          <Verdict checked={checked} givenLabel={t('games.listening.given')} />
        </>
      ) : (
        <form
          className="listening__form practice-form"
          id="practice-answer"
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            if (typed.trim()) give(typed)
          }}
        >
          <label htmlFor="heard-text">{t('practice.write')}</label>
          <div>
            <input
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect="off"
              autoFocus
              dir="ltr"
              id="heard-text"
              lang="en"
              maxLength={300}
              onChange={(event) => setTyped(event.target.value)}
              spellCheck={false}
              type="text"
              value={typed}
            />
          </div>
        </form>
      )}

      <div className="game-foot">
        <div />
        <div>
          {checked ? (
            // The key makes it a new button, or it would not take the focus.
            <Button autoFocus key="next" onClick={() => onDone(checked)} type="button">
              {t('practice.next')}
            </Button>
          ) : (
            <>
              <Button onClick={() => give('')} type="button" variant="ghost">{t('games.letters.skip')}</Button>
              <Button disabled={!typed.trim()} form="practice-answer" type="submit">
                {t('games.listening.check')}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

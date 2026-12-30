import { Gauge, Volume2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Burst } from '../../components/motion/Burst'
import { Button } from '../../components/ui/Button'
import { GlassCard } from '../../components/ui/GlassCard'
import { AnswerChoices } from '../../components/words/AnswerChoices'
import { WordPicture } from '../../components/words/WordCloth'
import { cn } from '../../lib/cn'
import { speak, useEnglishVoice } from '../../lib/speech'
import { GameFrame } from './GameFrame'
import { GameResult } from './GameResult'
import type { GameWord } from './game-words'
import type { ReviewWord } from './RoundReview'
import { isSameWord, similarWords } from './listening-words'

const roundLength = 10
/** The words that are not asked give the wrong answers. */
const poolSize = 30
const fits = (english: string) => /^[a-z]{2,14}$/i.test(english)

const modes = ['choose', 'type'] as const
type Mode = (typeof modes)[number]

export function ListeningGame() {
  // Kept here, so that a new round or level goes on in the same way.
  const [mode, setMode] = useState<Mode>('choose')
  return (
    <GameFrame fits={fits} game="listening" wordCount={poolSize}>
      {(words, playAgain) => (
        <ListeningRound mode={mode} onAgain={playAgain} onMode={setMode} pool={words} />
      )}
    </GameFrame>
  )
}

interface ListeningRoundProps {
  mode: Mode
  onAgain: () => void
  onMode: (mode: Mode) => void
  pool: GameWord[]
}

function ListeningRound({ mode, onAgain, onMode, pool }: ListeningRoundProps) {
  const { t } = useTranslation()
  const words = pool.slice(0, roundLength)
  const [index, setIndex] = useState(0)
  /** What was heard, by word: empty where there was no answer. */
  const [answers, setAnswers] = useState<string[]>([])

  if (index === words.length) {
    const review = words.map((word, place): ReviewWord => {
      const isRight = isSameWord(answers[place], word.english)
      return { ...word, given: isRight ? undefined : [answers[place]], outcome: isRight ? 'right' : 'wrong' }
    })
    const missed = review.filter(({ outcome }) => outcome === 'wrong').map(({ id }) => id)
    return (
      <GlassCard className="game-table">
        <GameResult
          celebrate={missed.length * 2 <= words.length}
          counts={missed.length < words.length}
          missed={missed}
          onAgain={onAgain}
          title={t('review.result', { known: words.length - missed.length, total: words.length })}
          words={review}
        />
      </GlassCard>
    )
  }

  const word = words[index]
  return (
    <GlassCard className="game-table">
      <div className="listening__head">
        <p className="game-count">
          {t('games.letters.count', { current: index + 1, total: words.length })}
        </p>
        <div aria-label={t('games.listening.mode')} className="listening__modes" role="group">
          {modes.map((value) => (
            <button
              aria-pressed={mode === value}
              key={value}
              onClick={() => onMode(value)}
              type="button"
            >
              {t(`games.listening.${value}`)}
            </button>
          ))}
        </div>
      </div>
      <ListeningWord
        key={word.id}
        mode={mode}
        onAnswer={(value) => setAnswers((given) => [...given, value])}
        onNext={() => setIndex(index + 1)}
        pool={pool}
        word={word}
      />
    </GlassCard>
  )
}

interface ListeningWordProps {
  mode: Mode
  onAnswer: (value: string) => void
  onNext: () => void
  pool: GameWord[]
  word: GameWord
}

function ListeningWord({ mode, onAnswer, onNext, pool, word }: ListeningWordProps) {
  const { t } = useTranslation()
  const hasVoice = useEnglishVoice()
  const [choices] = useState(() => similarWords(word, pool))
  const [answer, setAnswer] = useState<string | null>(null)
  const [typed, setTyped] = useState('')
  const [isMeaningShown, setIsMeaningShown] = useState(false)
  const [plays, setPlays] = useState(0)
  const isRight = answer !== null && isSameWord(answer, word.english)

  // The word is heard as soon as it comes up. Leaving the page stops the voice.
  useEffect(() => {
    speak(word.english)
    return () => window.speechSynthesis?.cancel()
  }, [word.english])

  function play(rate?: number) {
    setPlays((count) => count + 1)
    speak(word.english, { rate })
  }

  function give(value: string) {
    if (answer !== null || !value.trim()) return
    setAnswer(value)
    onAnswer(value)
  }

  return (
    <div className="listening">
      <div className="listening__sound">
        <button
          aria-label={t('games.listening.play')}
          className="listening__play"
          onClick={() => play()}
          type="button"
        >
          <Volume2 aria-hidden="true" key={plays} size={56} strokeWidth={1.8} />
        </button>
        <div>
          <Button onClick={() => play(0.55)} type="button" variant="secondary">
            <Gauge aria-hidden="true" size={18} />
            {t('games.listening.slow')}
          </Button>
          {answer === null && !isMeaningShown && (
            <Button onClick={() => setIsMeaningShown(true)} type="button" variant="ghost">
              {t('games.listening.meaning')}
            </Button>
          )}
          {answer === null && isMeaningShown && (
            <p className="listening__meaning" lang="uz">{word.translation}</p>
          )}
          {!hasVoice && <p className="listening__note">{t('games.listening.noVoice')}</p>}
        </div>
      </div>

      {answer !== null ? (
        <div className="listening__answer">
          <WordPicture word={word.english} />
          <div>
            <h2 className={cn(!isRight && 'is-missed')} lang="en">{word.english}</h2>
            <p lang="uz">{word.translation}</p>
          </div>
          {isRight && <Burst delay={0.15} />}
        </div>
      ) : mode === 'choose' ? (
        <AnswerChoices
          answer={word.english}
          choices={choices}
          chosen={null}
          keys
          lang="en"
          onChoose={give}
        />
      ) : (
        <form
          className="listening__form"
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            give(typed)
          }}
        >
          <label htmlFor="heard-word">{t('games.listening.label')}</label>
          <div>
            <input
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect="off"
              autoFocus
              dir="ltr"
              id="heard-word"
              lang="en"
              maxLength={40}
              onChange={(event) => setTyped(event.target.value)}
              spellCheck={false}
              type="text"
              value={typed}
            />
            <Button disabled={!typed.trim()} type="submit">{t('games.listening.check')}</Button>
          </div>
        </form>
      )}

      <div className="game-foot">
        <p role="status">
          {answer !== null && (
            <>
              {isRight ? t('games.right') : t('welcome.missed')}
              {!isRight && answer && (
                <span className="listening__given">
                  {t('games.listening.given')} <s lang="en">{answer}</s>
                </span>
              )}
            </>
          )}
        </p>
        <div>
          {answer === null ? (
            <Button onClick={() => { setAnswer(''); onAnswer('') }} type="button" variant="ghost">
              {t('games.letters.skip')}
            </Button>
          ) : (
            <Button autoFocus onClick={onNext}>{t('games.next')}</Button>
          )}
        </div>
      </div>
    </div>
  )
}

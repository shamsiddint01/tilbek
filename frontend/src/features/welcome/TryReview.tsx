import * as m from 'motion/react-m'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AnswerChoices } from '../../components/words/AnswerChoices'
import { WordPicture } from '../../components/words/WordCloth'
import { Button } from '../../components/ui/Button'
import { SpeakerButton } from '../../components/ui/SpeakerButton'

/** A visitor has no account, so these words live in the page. */
const words = [
  { word: 'butterfly', ipa: '/ˈbʌtəflaɪ/', answer: 'kapalak', choices: ['qush', 'kapalak', 'gul', 'baliq'] },
  { word: 'morning', ipa: '/ˈmɔːrnɪŋ/', answer: 'ertalab', choices: ['ertalab', 'kecha', 'yoz', 'hafta'] },
  { word: 'peaceful', ipa: '/ˈpiːsfəl/', answer: 'tinch', choices: ['qimmat', 'baland', 'eski', 'tinch'] },
]

const turn = { damping: 17, stiffness: 95, type: 'spring' } as const

/** The daily review in small: three words, nothing is saved. */
export function TryReview() {
  const { t } = useTranslation()
  const [answers, setAnswers] = useState<boolean[]>([])
  const [index, setIndex] = useState(0)
  const [chosen, setChosen] = useState<string | null>(null)
  const item = words.at(index)
  const isRight = chosen !== null && chosen === item?.answer

  function next() {
    setIndex((current) => current + 1)
    setChosen(null)
  }

  function choose(choice: string) {
    setChosen(choice)
    setAnswers((current) => [...current, choice === item?.answer])
  }

  if (!item || index >= words.length) {
    const known = answers.filter(Boolean).length
    return (
      <div className="try try--done">
        <ul className="try__results">
          {words.map(({ answer, word }, place) => (
            <li className={answers[place] ? 'is-right' : undefined} key={word}>
              <WordPicture word={word} />
              <strong lang="en">{word}</strong>
              <span lang="uz">{answer}</span>
            </li>
          ))}
        </ul>
        <div className="try__body">
          <div role="status">
            <h3>{t('welcome.result', { known, total: words.length })}</h3>
            <p>{t(known === words.length ? 'welcome.resultFull' : 'welcome.resultHint')}</p>
          </div>
          <Button
            autoFocus
            onClick={() => {
              setAnswers([])
              setIndex(0)
            }}
            type="button"
            variant="secondary"
          >
            {t('welcome.again')}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="try">
      <m.div
        animate={{ opacity: 1, rotateZ: -2, x: 0 }}
        className="try__scene"
        initial={{ opacity: 0, rotateZ: 9, x: 160 }}
        key={item.word}
        transition={turn}
      >
        <m.div
          animate={{ rotateY: chosen === null ? -14 : 180 }}
          className="try__card"
          initial={false}
          transition={turn}
        >
          <div className="try__front">
            <WordPicture word={item.word} />
            <strong aria-hidden="true">{item.word}</strong>
          </div>
          <div aria-hidden="true" className="try__back">
            <strong>{chosen !== null && item.answer}</strong>
          </div>
        </m.div>
      </m.div>
      <div className="try__body">
        <p className="try__count">
          <span>{t('welcome.recall')}</span>
          <span>{index + 1} / {words.length}</span>
        </p>
        <div className="try__word">
          <strong lang="en">{item.word}</strong>
          <SpeakerButton
            label={`${t('welcome.listen')}: ${item.word}`}
            unavailableLabel={t('welcome.noAudio')}
            word={item.word}
          />
          <span className="try__ipa">{item.ipa}</span>
        </div>
        <AnswerChoices
          answer={item.answer}
          choices={item.choices}
          chosen={chosen}
          onChoose={choose}
        />
        <div className="try__actions">
          <strong role="status">
            {chosen !== null && t(isRight ? 'welcome.right' : 'welcome.missed')}
          </strong>
          {chosen !== null && (
            <Button autoFocus onClick={next} type="button">
              {t(index === words.length - 1 ? 'welcome.finish' : 'welcome.next')}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

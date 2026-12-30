import { Check, RotateCcw, X } from 'lucide-react'
import { Fragment, useId } from 'react'
import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { intlLocale } from '../../i18n/locales'

const outcomes = ['wrong', 'helped', 'right'] as const
/** `helped`: right in the end, but after a wrong try or with a hint. */
type Outcome = (typeof outcomes)[number]
const icons = { wrong: X, helped: RotateCcw, right: Check }

export interface ReviewWord {
  id: number
  english: string
  translation: string
  outcome: Outcome
  /** The learner's wrong answers. An empty one means that there was no answer. */
  given?: string[]
  /** Language of those answers, where it is always the same. */
  givenLang?: 'en' | 'uz'
  hint?: boolean
}

interface RoundReviewProps {
  /** In the order they were played. */
  words: ReviewWord[]
  accuracy?: number
}

/** The round that just ended: how it went and what was answered, mistakes first. */
export function RoundReview({ accuracy, words }: RoundReviewProps) {
  const { i18n, t } = useTranslation()
  const titleId = useId()
  const count = (outcome: Outcome) => words.filter((word) => word.outcome === outcome).length
  const share = accuracy ?? count('right') / words.length
  const sorted = outcomes.flatMap((outcome) => words.filter((word) => word.outcome === outcome))

  return (
    <section aria-labelledby={titleId} className="round-review">
      <h3 id={titleId}>{t('games.review.title')}</h3>
      <dl className="round-review__totals">
        <div>
          <dt>{t('games.review.accuracy')}</dt>
          <dd>
            {new Intl.NumberFormat(intlLocale(i18n.language), {
              maximumFractionDigits: 0,
              style: 'percent',
            }).format(share)}
          </dd>
        </div>
        {[...outcomes].reverse().map((outcome) => count(outcome) > 0 && (
          <div key={outcome}>
            <dt>{t(`games.review.${outcome}`)}</dt>
            <dd className={`is-${outcome}`}>{count(outcome)}</dd>
          </div>
        ))}
      </dl>
      <div aria-hidden="true" className="round-review__strip">
        {words.map(({ outcome }, index) => <i className={`is-${outcome}`} key={index} />)}
      </div>
      <ul className="game-words">
        {sorted.map(({ english, given, givenLang, hint, id, outcome, translation }, index) => {
          const Icon = icons[outcome]
          const answers = given?.filter(Boolean) ?? []
          return (
            <li key={`${id}-${index}`} style={{ '--index': index } as CSSProperties}>
              <Icon aria-label={t(`games.review.${outcome}`)} className={`is-${outcome}`} role="img" size={20} />
              <div>
                <p>
                  <Link lang="en" to={`/dictionary?search=${encodeURIComponent(english)}`}>{english}</Link>
                  <span lang="uz">{translation}</span>
                </p>
                {answers.length > 0 ? (
                  <p>
                    {t('games.listening.given')}{' '}
                    {answers.map((answer, place) => (
                      <Fragment key={answer}>
                        {place > 0 && ', '}
                        <bdi lang={givenLang}><s>{answer}</s></bdi>
                      </Fragment>
                    ))}
                  </p>
                ) : given && <p>{t('games.review.noAnswer')}</p>}
                {hint && <p>{t('games.review.hint')}</p>}
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

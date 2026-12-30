import { useTranslation } from 'react-i18next'
import { Burst } from '../../components/motion/Burst'
import { CountUp } from '../../components/motion/CountUp'
import { cn } from '../../lib/cn'
import { goodScore } from './score'
import type { Checked } from './score'

/** The text with its mistakes marked. */
export function MarkedText({ checked }: { checked: Checked }) {
  return (
    <p className="practice-text" dir="ltr" lang="en">
      {checked.words.map(({ mark, text }, index) => (
        <span key={index}>
          {index > 0 && ' '}
          <span className={cn('practice-word', `is-${mark}`)}>{text}</span>
        </span>
      ))}
    </p>
  )
}

/** The score, the words to look at again and what was heard or typed. */
export function Verdict({ checked, givenLabel }: { checked: Checked; givenLabel: string }) {
  const { t } = useTranslation()
  const { given, score, words } = checked
  const mistakes = words
    .filter(({ mark }) => mark !== 'right')
    .map(({ text }) => text.replace(/[.,!?;:"“”()]/g, ''))
  return (
    <div className="practice-verdict">
      <p className={cn('practice-score', score < goodScore && 'is-low')} dir="ltr">
        <span aria-hidden="true"><CountUp value={score} /></span> <small aria-hidden="true">/ 100</small>
        {score === 100 && <Burst delay={0.15} />}
      </p>
      <div role="status">
        <span className="sr-only">{score} / 100. </span>
        <p>
          <strong>
            {score === 100 ? (
              t('practice.perfect')
            ) : mistakes.length > 0 ? (
              <>{t('practice.mistakes')} <bdi lang="en">{mistakes.join(', ')}</bdi></>
            ) : (
              t('practice.extra')
            )}
          </strong>
        </p>
        {given && score < 100 && <p>{givenLabel} <bdi lang="en">{given}</bdi></p>}
      </div>
    </div>
  )
}

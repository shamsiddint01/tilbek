import * as m from 'motion/react-m'
import { useTranslation } from 'react-i18next'
import { Burst } from '../../components/motion/Burst'
import { Select } from '../../components/ui/Select'
import { goalOptions, useDailyGoal } from './daily-goal'

/** Today's answers against the learner's own goal. */
export function DailyGoal({ done }: { done: number }) {
  const { t } = useTranslation()
  const { error, goal, setGoal } = useDailyGoal()
  const reached = done >= goal
  return (
    <div className="daily-goal">
      <p>
        <span>{t('habit.goal')}</span>
        <strong>{t('habit.goalCount', { done, total: goal })}</strong>
      </p>
      <div aria-hidden="true" className="daily-goal__bar">
        <m.span
          animate={{ scaleX: Math.min(1, done / goal) }}
          initial={{ scaleX: 0 }}
          transition={{ damping: 20, delay: 0.3, stiffness: 80, type: 'spring' }}
        />
      </div>
      {reached && <Burst delay={0.9} />}
      <div className="daily-goal__foot">
        <span role="status">{reached ? t('habit.goalDone') : ''}</span>
        <Select
          label={t('habit.goalLabel')}
          onChange={(event) => setGoal(Number(event.target.value))}
          options={goalOptions.map((count) => ({
            value: String(count),
            label: t('habit.goalOption', { count }),
          }))}
          value={String(goal)}
        />
      </div>
      {error && <p className="inline-error" role="alert">{error}</p>}
    </div>
  )
}

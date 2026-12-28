import { Snowflake } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { chooseSnow, isWinter, useSnow } from './snow'

export function SnowToggle() {
  const { t } = useTranslation()
  const falling = useSnow()
  if (!isWinter()) return null
  const label = t(falling ? 'habit.snowOff' : 'habit.snowOn')
  return (
    <button
      aria-label={label}
      className="icon-button snow-toggle"
      onClick={() => chooseSnow(!falling)}
      title={label}
      type="button"
    >
      <Snowflake aria-hidden="true" size={18} />
    </button>
  )
}

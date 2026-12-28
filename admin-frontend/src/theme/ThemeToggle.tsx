import { Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { chooseTheme, useTheme } from './theme'

export function ThemeToggle() {
  const { t } = useTranslation()
  const dark = useTheme() === 'dark'
  const label = t(dark ? 'atlas.toLight' : 'atlas.toDark')
  const Icon = dark ? Sun : Moon
  return (
    <button
      aria-label={label}
      className="icon-button"
      onClick={() => chooseTheme(dark ? 'light' : 'dark')}
      title={label}
      type="button"
    >
      <Icon aria-hidden="true" size={18} />
    </button>
  )
}

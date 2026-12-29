import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

const storageKey = 'blackpearl.theme'
const systemDark = window.matchMedia('(prefers-color-scheme: dark)')
const listeners = new Set<() => void>()

function stored(): Theme | null {
  try {
    const value = window.localStorage.getItem(storageKey)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

const current = (): Theme => stored() ?? (systemDark.matches ? 'dark' : 'light')

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme
  for (const listener of listeners) listener()
}

/** Until someone picks a theme, the site follows their computer or phone. */
export function startTheme() {
  apply(current())
  systemDark.addEventListener('change', () => apply(current()))
}

export function chooseTheme(theme: Theme) {
  try {
    window.localStorage.setItem(storageKey, theme)
  } catch {
    // Storage can be unavailable; the choice then lasts until reload.
  }
  apply(theme)
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'),
  )
}

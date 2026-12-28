import { useSyncExternalStore } from 'react'

export type Theme = 'light' | 'dark'

const storageKey = 'blackpearl.look'
const listeners = new Set<() => void>()

function stored(): Theme | null {
  try {
    const value = window.localStorage.getItem(storageKey)
    return value === 'light' || value === 'dark' ? value : null
  } catch {
    return null
  }
}

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme
  for (const listener of listeners) listener()
}

/** The site is light until someone picks dark with the moon button. */
export function startTheme() {
  apply(stored() ?? 'light')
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

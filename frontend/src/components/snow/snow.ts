import { useSyncExternalStore } from 'react'

const storageKey = 'blackpearl.snow'
const listeners = new Set<() => void>()

/** December to February. Delete `components/snow` and its uses to end it. */
export function isWinter(date = new Date()) {
  return [11, 0, 1].includes(date.getMonth())
}

function readChoice() {
  try {
    return window.localStorage.getItem(storageKey) !== 'off'
  } catch {
    return true
  }
}

let falling = readChoice()

export function useSnow() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => falling,
  )
}

/** Winter decorations are on: the season is right and nobody switched them off. */
export function useWinter() {
  const falling = useSnow()
  return falling && isWinter()
}

export function chooseSnow(next: boolean) {
  falling = next
  try {
    window.localStorage.setItem(storageKey, next ? 'on' : 'off')
  } catch {
    // Storage can be unavailable; the choice then lasts until reload.
  }
  listeners.forEach((listener) => listener())
}

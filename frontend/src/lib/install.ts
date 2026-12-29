import { useSyncExternalStore } from 'react'

/** Chromium's own event; it has no type in TypeScript yet. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>
}

let offer: InstallPromptEvent | null = null
const listeners = new Set<() => void>()

function setOffer(next: InstallPromptEvent | null) {
  offer = next
  listeners.forEach((listener) => listener())
}

/** Runs before the first page, because the browser makes its offer only once. */
export function startInstall() {
  window.addEventListener('beforeinstallprompt', (event) => {
    // Without this Android shows its own bar; the menu has a button instead.
    event.preventDefault()
    setOffer(event as InstallPromptEvent)
  })
  window.addEventListener('appinstalled', () => setOffer(null))
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    // The site works without it; only the offline page is missing then.
    navigator.serviceWorker.register('/sw.js').catch(() => undefined)
  }
}

const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  ('standalone' in navigator && navigator.standalone === true)

/** iPads say that they are Macs, but a Mac has no touch screen. */
const isApplePhone = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

/** `ask`: the browser can install the site now. `steps`: only the person can, on an iPhone or iPad. */
function installWay(): 'ask' | 'steps' | null {
  if (isInstalled()) return null
  if (offer) return 'ask'
  return isApplePhone() ? 'steps' : null
}

export function useInstall() {
  const way = useSyncExternalStore((onChange) => {
    listeners.add(onChange)
    return () => listeners.delete(onChange)
  }, installWay)
  const ask = async () => {
    const current = offer
    // An offer can be used once, whatever the answer is.
    setOffer(null)
    await current?.prompt()
  }
  return { way, ask }
}

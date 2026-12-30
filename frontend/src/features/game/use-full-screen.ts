import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Lets one element fill the screen. The page's own styles make it as large as the window;
 * the browser's full screen is added where it exists. iPhones do not have it.
 */
export function useFullScreen() {
  const ref = useRef<HTMLDivElement | null>(null)
  const [big, setBig] = useState(false)

  const open = useCallback(() => {
    setBig(true)
    ref.current?.requestFullscreen?.().catch(() => undefined)
  }, [])

  const close = useCallback(() => {
    setBig(false)
    if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined)
  }, [])

  useEffect(() => {
    if (!big) return
    const onChange = () => {
      if (!document.fullscreenElement) setBig(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('fullscreenchange', onChange)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('fullscreenchange', onChange)
      window.removeEventListener('keydown', onKey)
    }
  }, [big, close])

  return { big, close, open, ref }
}

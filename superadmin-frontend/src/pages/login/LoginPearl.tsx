import { useEffect, useRef, useState } from 'react'
import pearlDark from '../../assets/pearl/pearl-dark.webp'
import pearlLight from '../../assets/pearl/pearl-light.webp'
import { useTheme } from '../../theme/theme'
import type { PearlView } from './pearl-view'

/** Some people and some connections are better served by the picture. */
function wantsPicture() {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches || Boolean(connection?.saveData)
}

interface LoginPearlProps {
  /** Sends ripples for as long as the server is being asked. */
  isBusy: boolean
  /** Every change of this number sends one ripple. */
  stirs: number
}

/** The black pearl. A picture first; the 3D one takes over once it has loaded. */
export function LoginPearl({ isBusy, stirs }: LoginPearlProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const view = useRef<PearlView | null>(null)
  const [isReady, setIsReady] = useState(false)
  const isDark = useTheme() === 'dark'
  const dark = useRef(isDark)

  useEffect(() => {
    dark.current = isDark
    view.current?.dress(isDark)
  }, [isDark])

  useEffect(() => {
    if (stirs) view.current?.stir()
  }, [stirs])

  useEffect(() => {
    if (!isBusy) return
    const timer = window.setInterval(() => view.current?.stir(), 650)
    return () => window.clearInterval(timer)
  }, [isBusy])

  useEffect(() => {
    if (wantsPicture()) return
    let isGone = false
    let stop = () => {}

    async function start() {
      const { createPearlView } = await import('./pearl-view')
      if (isGone || !canvas.current) return
      const pearl = createPearlView(canvas.current, dark.current)
      view.current = pearl
      const wake = () => pearl.run(!document.hidden)
      const move = (event: PointerEvent) => {
        if (event.pointerType !== 'mouse') return
        pearl.look((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1)
      }
      document.addEventListener('visibilitychange', wake)
      window.addEventListener('pointermove', move, { passive: true })
      stop = () => {
        document.removeEventListener('visibilitychange', wake)
        window.removeEventListener('pointermove', move)
        pearl.destroy()
      }
      wake()
      setIsReady(true)
    }

    // The form comes first. Without 3D graphics the picture simply stays.
    const timer = window.setTimeout(() => void start().catch(() => {}), 60)
    return () => {
      isGone = true
      window.clearTimeout(timer)
      stop()
      view.current = null
    }
  }, [])

  return (
    <div aria-hidden="true" className="login-pearl" data-ready={isReady}>
      <img alt="" height="640" src={isDark ? pearlDark : pearlLight} width="640" />
      <canvas onPointerDown={({ clientX, clientY }) => view.current?.press(clientX, clientY)} ref={canvas} />
    </div>
  )
}

import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import pearlDark from '../../../assets/pearl/pearl-dark.webp'
import pearlLight from '../../../assets/pearl/pearl-light.webp'
import { useWinter } from '../../../components/snow/snow'
import { useTheme } from '../../../theme/theme'
import { glideDown } from './glide'
import type { PearlScene } from './pearl-scene'
import { storyWords } from './story-words'

/** Says the word aloud when the browser can. */
function say(word: string) {
  if (!('speechSynthesis' in window)) return
  const speech = new SpeechSynthesisUtterance(word)
  speech.lang = 'en-US'
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(speech)
}

/** One panel of the story is one step of `tell`; the text fades as it leaves. */
function follow(story: HTMLElement, stage: HTMLElement, scene: PearlScene) {
  const panels = [...story.querySelectorAll<HTMLElement>('[data-panel]')]
  function read() {
    // The stage sticks while the story passes under it.
    const box = stage.getBoundingClientRect()
    const place = (box.top - story.getBoundingClientRect().top) / box.height
    scene.tell(Math.min(Math.max(place, 0), 3.6))
    panels.forEach((panel, index) => {
      const away = Math.abs(place - index)
      const isLast = index === panels.length - 1 && place > index
      panel.style.opacity = isLast ? '1' : String(Math.min(Math.max(1.5 - away * 3, 0), 1))
    })
  }
  read()
  window.addEventListener('scroll', read, { passive: true })
  window.addEventListener('resize', read, { passive: true })
  return () => {
    window.removeEventListener('scroll', read)
    window.removeEventListener('resize', read)
    for (const panel of panels) panel.style.opacity = ''
  }
}

interface PearlStageProps {
  onFail: () => void
  story: RefObject<HTMLElement | null>
}

/** The 3D pearl. It loads after the page and waits when nobody sees it. */
export function PearlStage({ onFail, story }: PearlStageProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<PearlScene | null>(null)
  const drag = useRef<{ far: number; x: number } | null>(null)
  const [isReady, setIsReady] = useState(false)
  const isDark = useTheme() === 'dark'
  const isWinter = useWinter()
  const look = useRef({ dark: isDark, snow: isWinter })

  useEffect(() => {
    look.current = { dark: isDark, snow: isWinter }
    scene.current?.dress(look.current)
  }, [isDark, isWinter])

  useEffect(() => {
    let isGone = false
    const stops: (() => void)[] = []

    async function start() {
      const { createPearlScene } = await import('./pearl-scene')
      const element = canvas.current
      if (isGone || !element || !story.current) return
      const pearl = await createPearlScene(element, storyWords, look.current, say)
      if (isGone) return pearl.destroy()
      scene.current = pearl
      pearl.dress(look.current)
      stops.push(follow(story.current, element, pearl), pearl.destroy)

      let isNear = true
      const wake = () => pearl.run(isNear && !document.hidden)
      const watch = new IntersectionObserver(([entry]) => {
        isNear = entry.isIntersecting
        wake()
      })
      watch.observe(element)
      document.addEventListener('visibilitychange', wake)
      const move = (event: globalThis.PointerEvent) => {
        if (event.pointerType !== 'mouse') return
        pearl.look((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1)
      }
      window.addEventListener('pointermove', move, { passive: true })
      stops.push(() => {
        watch.disconnect()
        document.removeEventListener('visibilitychange', wake)
        window.removeEventListener('pointermove', move)
      })
      setIsReady(true)
      stops.push(glideDown(story.current))
    }

    // The text of the page comes first.
    const timer = window.setTimeout(() => {
      start().catch(() => {
        if (!isGone) onFail()
      })
    }, 60)
    return () => {
      isGone = true
      window.clearTimeout(timer)
      for (const stop of stops) stop()
      scene.current = null
    }
  }, [onFail, story])

  function move(event: PointerEvent<HTMLCanvasElement>) {
    const { clientX, clientY, currentTarget } = event
    if (drag.current) {
      const step = clientX - drag.current.x
      drag.current = { far: drag.current.far + Math.abs(step), x: clientX }
      scene.current?.pull(-step * 0.03)
      return
    }
    currentTarget.style.cursor = scene.current?.hits(clientX, clientY) ? 'pointer' : ''
  }

  function press({ clientX, clientY }: PointerEvent<HTMLCanvasElement>) {
    if (drag.current && drag.current.far < 8) scene.current?.press(clientX, clientY)
    drag.current = null
  }

  return (
    <div aria-hidden="true" className="story__stage" data-ready={isReady}>
      <img alt="" height="640" src={isDark ? pearlDark : pearlLight} width="640" />
      <canvas
        onPointerCancel={() => { drag.current = null }}
        onPointerDown={({ clientX }) => { drag.current = { far: 0, x: clientX } }}
        onPointerLeave={() => { drag.current = null }}
        onPointerMove={move}
        onPointerUp={press}
        ref={canvas}
      />
    </div>
  )
}

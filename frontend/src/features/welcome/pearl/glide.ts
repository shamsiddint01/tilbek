/** Seconds to stay at the first screen and at each step, and to go to the next. */
const stays = [5, 4.5, 6, 5]
const trip = 3.2

const takeovers = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const
const ease = (share: number) => share * share * share * (share * (share * 6 - 15) + 10)

/** The scroll position that puts this part of the page right under the header. */
const placeOf = (part: Element) =>
  window.scrollY + part.getBoundingClientRect().top - (parseFloat(getComputedStyle(part).scrollMarginTop) || 0)

/**
 * Moves the page down by itself, from step to step, and ends at the part after
 * the story. The first scroll, touch, press or key of the visitor ends it for good.
 */
export function glideDown(story: HTMLElement) {
  const next = story.nextElementSibling
  const stops = [...story.querySelectorAll('[data-panel]'), ...(next ? [next] : [])]
  let request = 0
  let last = performance.now()
  let clock = 0
  let at = 0
  let from = 0
  let to = 0
  let isGliding = false
  let expected = window.scrollY

  function end() {
    window.cancelAnimationFrame(request)
    for (const name of takeovers) window.removeEventListener(name, end)
  }

  function frame(now: number) {
    // The scrollbar, a link or a search in the page moved it: let go.
    if (Math.abs(window.scrollY - expected) > 3) return end()
    request = window.requestAnimationFrame(frame)
    // Nobody wants a button to leave while they aim at it.
    const isAiming = !isGliding && document.querySelector('main a:hover, main button:hover')
    if (!isAiming) clock += Math.min((now - last) / 1000, 0.1)
    last = now

    if (!isGliding) {
      if (clock < stays[at]) return
      isGliding = true
      clock = 0
      from = window.scrollY
      to = placeOf(stops[at + 1])
    }
    const share = Math.min(clock / trip, 1)
    window.scrollTo({ behavior: 'instant', top: from + (to - from) * ease(share) })
    expected = window.scrollY
    if (share < 1) return
    isGliding = false
    clock = 0
    at += 1
    if (at >= stops.length - 1) end()
  }

  if (window.scrollY > 3 || window.location.hash || stops.length < 2) return end
  for (const name of takeovers) window.addEventListener(name, end, { passive: true })
  request = window.requestAnimationFrame(frame)
  return end
}

import type { createBrowserRouter, NavigateOptions, To } from 'react-router-dom'
import './page-turn.css'

/** The sections in the order of the menu, like chapters of a book. */
const chapters = [
  'dashboard',
  'translator',
  'dictionary',
  'reviews',
  'vocabulary',
  'learn',
  'level-test',
  'statistics',
  'achievements',
  'practice',
  'games',
  'profile',
  'help',
]

/** The place of a page in the book, or -1 outside it (welcome, sign-in). */
function pageNumber(path: string) {
  const [chapter = '', page] = path.split('/').filter(Boolean)
  const place = chapters.indexOf(chapter)
  return place < 0 ? -1 : place + (page ? 0.5 : 0)
}

function pathOf(to: To | null) {
  return (typeof to === 'string' ? to.split(/[?#]/)[0] : to?.pathname) ?? ''
}

/** Each page has its own name, so the old and the new one can move apart. */
export function pageName(path: string) {
  return `page${path.replace(/[^a-z0-9]+/gi, '-')}`
}

/** Slides pages like sheets of paper: later sections from the right, earlier ones from the left. */
export function turnPages(router: ReturnType<typeof createBrowserRouter>) {
  const navigate = router.navigate as (to: To | null, options?: NavigateOptions) => Promise<void>

  router.navigate = ((to: To | number | null, options?: NavigateOptions) => {
    if (typeof to === 'number') return navigate(to as unknown as To)
    const from = pageNumber(router.state.location.pathname)
    const next = pageNumber(pathOf(to))
    const viewTransition =
      !options?.replace &&
      from >= 0 &&
      next >= 0 &&
      from !== next &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    return navigate(to, { ...options, viewTransition })
  }) as typeof router.navigate

  // Also runs for the browser's back button, just before the pages start to move.
  router.subscribe((state, { viewTransitionOpts }) => {
    if (!viewTransitionOpts) return
    // On the way back the two places can arrive the other way round.
    const { currentLocation, nextLocation } = viewTransitionOpts
    const next = state.location.pathname
    const from = nextLocation.pathname === next ? currentLocation.pathname : nextLocation.pathname
    const root = document.documentElement
    root.dataset.turn = pageNumber(next) > pageNumber(from) ? 'onward' : 'back'
    root.dataset.page = 'leaving'
  })
}

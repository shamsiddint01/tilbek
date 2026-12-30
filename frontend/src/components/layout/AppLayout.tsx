import * as m from 'motion/react-m'
import { useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import {
  Activity,
  ArrowLeftRight,
  BookOpen,
  Bookmark,
  CircleHelp,
  Gamepad2,
  LayoutDashboard,
  LogOut,
  Mic,
  Menu,
  RotateCcw,
  Search,
  Trophy,
  UserRound,
  X,
} from 'lucide-react'
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
  useNavigationType,
} from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import pearlMark from '../../assets/pearl.svg'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { clearAuthSession, getAuthSession } from '../../services/auth-session'
import { publicApi } from '../../services/public'
import { chooseLocale } from '../../i18n'
import { isSupportedLocale, localeOptions } from '../../i18n/locales'
import { useReviews } from '../../features/reviews/use-reviews'
import { ThemeToggle } from '../../theme/ThemeToggle'
import { pageName } from '../../app/router/page-turn'
import { SnowToggle } from '../snow/SnowToggle'
import { Select } from '../ui/Select'
import { InstallApp } from './InstallApp'
import { Announcement } from './Announcement'
import { WhatsNew } from './WhatsNew'

type NavigationKey =
  | 'dashboard'
  | 'dictionary'
  | 'vocabulary'
  | 'reviews'
  | 'statistics'
  | 'achievements'
  | 'translator'
  | 'games'
  | 'practice'
  | 'profile'
  | 'help'

interface NavigationItem {
  to: string
  label: NavigationKey
  icon: LucideIcon
}

const navigationItems: NavigationItem[] = [
  { to: '/dashboard', label: 'dashboard', icon: LayoutDashboard },
  { to: '/translator', label: 'translator', icon: ArrowLeftRight },
  { to: '/dictionary', label: 'dictionary', icon: BookOpen },
  { to: '/reviews', label: 'reviews', icon: RotateCcw },
  { to: '/vocabulary', label: 'vocabulary', icon: Bookmark },
  { to: '/statistics', label: 'statistics', icon: Activity },
  { to: '/achievements', label: 'achievements', icon: Trophy },
  { to: '/practice', label: 'practice', icon: Mic },
  { to: '/games', label: 'games', icon: Gamepad2 },
  { to: '/profile', label: 'profile', icon: UserRound },
  { to: '/help', label: 'help', icon: CircleHelp },
]

/** The bar behind the open page's link. It slides when another page opens. */
function NavMarker({ path }: { path: string }) {
  const marker = useRef<HTMLSpanElement>(null)
  const [spot, setSpot] = useState<{ height: number; y: number } | null>(null)
  useLayoutEffect(() => {
    const link = marker.current?.parentElement?.querySelector<HTMLElement>('.nav-link--active')
    setSpot(link ? { height: link.offsetHeight, y: link.offsetTop } : null)
  }, [path])
  return (
    <span aria-hidden="true" className="nav-marker" ref={marker}>
      {spot && (
        <m.span
          animate={spot}
          initial={false}
          transition={{ damping: 32, stiffness: 420, type: 'spring' }}
        />
      )}
    </span>
  )
}

export function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { i18n, t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const navigationType = useNavigationType()
  const searchValue =
    location.pathname === '/dictionary'
      ? new URLSearchParams(location.search).get('search') ?? ''
      : ''
  // The field keeps its own text, because the address changes too slowly to type
  // into. Another page, a search made there and the back button come from the address.
  const [typed, setTyped] = useState(searchValue)
  const [seenPlace, setSeenPlace] = useState(location.key)
  if (location.key !== seenPlace) {
    setSeenPlace(location.key)
    if (navigationType === 'POP' || !location.state?.fromTopbar) setTyped(searchValue)
  }
  const activeLocale = i18n.resolvedLanguage ?? i18n.language
  const currentLocale = isSupportedLocale(activeLocale) ? activeLocale : 'uz'
  const session = getAuthSession()
  const queryClient = useQueryClient()
  const publicSettings = useQuery({
    queryKey: ['public-settings'],
    queryFn: ({ signal }) => publicApi.settings(signal),
    staleTime: 5 * 60_000,
    retry: false,
  })
  const dueCount = useReviews().data?.dueCount ?? 0
  const appName = publicSettings.data?.appName || t('brand')

  function signOut() {
    clearAuthSession()
    queryClient.clear()
    navigate('/', { replace: true })
  }

  // A new page starts at its top; the back button returns to the old place.
  useLayoutEffect(() => {
    if (navigationType !== 'POP') window.scrollTo(0, 0)
    document.documentElement.dataset.page = 'arriving'
  }, [location.pathname, navigationType])

  if (!session) {
    // The page that was asked for opens after signing in.
    return <Navigate replace state={{ from: location.pathname + location.search }} to="/login" />
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = typed.trim()
    navigate(query ? `/dictionary?search=${encodeURIComponent(query)}` : '/dictionary')
  }

  function changeLanguage(value: string) {
    if (isSupportedLocale(value)) {
      chooseLocale(value)
    }
  }

  function closeMenus() {
    setMobileMenuOpen(false)
  }

  return (
    <div className="app-shell">
      {mobileMenuOpen && (
        <button
          aria-label={t('layout.closeMenu')}
          className="mobile-scrim"
          onClick={() => setMobileMenuOpen(false)}
          type="button"
        />
      )}

      <aside
        aria-label={t('layout.workspace')}
        className={`sidebar${mobileMenuOpen ? ' sidebar--open' : ''}`}
        id="primary-navigation"
      >
        <Link
          className="brand-lockup"
          onClick={closeMenus}
          to="/dashboard"
        >
          <img alt="" className="brand-lockup__mark" height="40" src={pearlMark} width="40" />
          <span className="brand-lockup__text">
            <strong>{appName}</strong>
            <span>{t('brandTagline')}</span>
          </span>
        </Link>

        <nav className="sidebar__nav">
          <NavMarker path={location.pathname} />
          {navigationItems.map(({ icon: Icon, label, to }) => (
            <NavLink
              className={({ isActive }) =>
                `nav-link${isActive ? ' nav-link--active' : ''}`
              }
              key={to}
              onClick={closeMenus}
              to={to}
            >
              <Icon aria-hidden="true" size={19} strokeWidth={1.8} />
              <span>{t(label === 'games' ? 'games.nav' : `nav.${label}`)}</span>
              {label === 'reviews' && dueCount > 0 && (
                <span
                  aria-label={t('review.due', { count: dueCount })}
                  className="nav-link__count"
                >
                  {dueCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
        <InstallApp />
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar__leading">
            <button
              aria-controls="primary-navigation"
              aria-expanded={mobileMenuOpen}
              aria-label={
                mobileMenuOpen ? t('layout.closeMenu') : t('layout.openMenu')
              }
              className="icon-button mobile-menu-toggle"
              onClick={() => setMobileMenuOpen((isOpen) => !isOpen)}
              type="button"
            >
              {mobileMenuOpen ? (
                <X aria-hidden="true" size={20} />
              ) : (
                <Menu aria-hidden="true" size={20} />
              )}
            </button>
          </div>

          <div className="topbar__actions">
            <form className="topbar-search" onSubmit={submitSearch} role="search">
              <Search aria-hidden="true" size={17} />
              <input
                aria-label={t('layout.search')}
                onChange={(event) => {
                  setTyped(event.target.value)
                  const query = event.target.value.trim()
                  navigate(query ? `/dictionary?search=${encodeURIComponent(query)}` : '/dictionary', {
                    replace: true,
                    state: { fromTopbar: true },
                  })
                }}
                placeholder={t('layout.searchPlaceholder')}
                type="search"
                value={typed}
              />
            </form>
            <div className="topbar__language">
              <Select
                aria-label={t('layout.language')}
                className="language-select"
                label={t('layout.language')}
                onChange={(event) => changeLanguage(event.target.value)}
                options={localeOptions}
                value={currentLocale}
              />
            </div>
            {location.pathname === '/dashboard' && <SnowToggle />}
            <ThemeToggle />
            <button
              aria-label={t('account.signOut')}
              className="icon-button topbar__signout"
              onClick={signOut}
              title={session.username ? `${t('account.signOut')} (@${session.username})` : t('account.signOut')}
              type="button"
            >
              <LogOut aria-hidden="true" size={18} />
            </button>
          </div>
        </header>
        <Announcement text={publicSettings.data?.announcement ?? ''} />
        <WhatsNew />

        {['coral', 'yellow', 'teal'].map((colour) => (
          <span aria-hidden="true" className={`page-sheet page-sheet--${colour}`} key={colour} />
        ))}
        <div className="page-paper" style={{ viewTransitionName: pageName(location.pathname) }}>
          <main className="main-content" key={location.pathname} id="main-content">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  )
}

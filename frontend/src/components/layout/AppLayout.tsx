import { useEffect, useState, type FormEvent } from 'react'
import {
  Activity,
  ArrowLeftRight,
  BookOpen,
  Bookmark,
  Gamepad2,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  X,
} from 'lucide-react'
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import pearlMark from '../../assets/pearl.svg'
import { isSupportedLocale } from '../../types'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { clearAuthSession, getAuthSession } from '../../services/auth-session'
import { publicApi } from '../../services/public'
import { chooseLocale } from '../../i18n'
import { Select } from '../ui/Select'

type NavigationKey =
  | 'dashboard'
  | 'dictionary'
  | 'vocabulary'
  | 'statistics'
  | 'translator'
  | 'game'

interface NavigationItem {
  to: string
  label: NavigationKey
  icon: LucideIcon
}

const navigationItems: NavigationItem[] = [
  { to: '/dashboard', label: 'dashboard', icon: LayoutDashboard },
  { to: '/translator', label: 'translator', icon: ArrowLeftRight },
  { to: '/dictionary', label: 'dictionary', icon: BookOpen },
  { to: '/vocabulary', label: 'vocabulary', icon: Bookmark },
  { to: '/statistics', label: 'statistics', icon: Activity },
  { to: '/game', label: 'game', icon: Gamepad2 },
]

export function AppLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { i18n, t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const searchValue =
    location.pathname === '/dictionary'
      ? new URLSearchParams(location.search).get('search') ?? ''
      : ''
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
  const appName = publicSettings.data?.appName || t('brand')

  function signOut() {
    clearAuthSession()
    queryClient.clear()
    navigate('/login', { replace: true })
  }

  useEffect(() => {
    document.documentElement.lang = currentLocale
  }, [currentLocale])

  if (!session) {
    return <Navigate replace to="/login" />
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const query = searchValue.trim()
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
          aria-label={t('brand')}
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

        <p className="sidebar__section-label">{t('layout.workspace')}</p>
        <nav className="sidebar__nav">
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
              <span>{t(`nav.${label}`)}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar__bottom">
          <div aria-hidden="true" className="sidebar__glow" />
          <p>{t('brandTagline')}</p>
          <span className="preview-pill">{t('layout.preview')}</span>
        </div>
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
            <span className="topbar__context">{t('brandTagline')}</span>
          </div>

          <div className="topbar__actions">
            <form className="topbar-search" onSubmit={submitSearch} role="search">
              <Search aria-hidden="true" size={17} />
              <input
                aria-label={t('layout.search')}
                onChange={(event) => {
                  const query = event.target.value.trim()
                  navigate(query ? `/dictionary?search=${encodeURIComponent(query)}` : '/dictionary', {
                    replace: true,
                  })
                }}
                placeholder={t('layout.searchPlaceholder')}
                type="search"
                value={searchValue}
              />
            </form>
            <div className="topbar__language">
              <Select
                aria-label={t('layout.language')}
                className="language-select"
                label={t('layout.language')}
                onChange={(event) => changeLanguage(event.target.value)}
                options={[
                  { value: 'uz', label: t('common.languageUz') },
                  { value: 'en', label: t('common.languageEn') },
                  { value: 'ru', label: t('common.languageRu') },
                ]}
                value={currentLocale}
              />
            </div>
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

        <main className="main-content" key={location.pathname} id="main-content">
          <Outlet />
        </main>
        <footer className="app-footer">
          <span>{t('brand')}</span>
          <span>{t('brandTagline')}</span>
        </footer>
      </div>
    </div>
  )
}

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { BookOpen, GraduationCap, KeyRound, LayoutDashboard, LogOut, Menu, ScrollText, Settings2, ShieldCheck, Users, X } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import * as m from 'motion/react-m'
import { Suspense, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import pearlMark from '../assets/pearl.svg'
import { ErrorState } from '../components/ui/ErrorState'
import { GlassCard } from '../components/ui/GlassCard'
import { Loading } from '../components/ui/Loading'
import { Select } from '../components/ui/Select'
import { chooseLocale } from '../i18n'
import { useAdminAccess, useErrorMessage } from '../pages/admin-utils'
import { publicApi } from '../services/admin'
import { clearAuthSession, getAuthSession } from '../services/auth-session'
import { ThemeToggle } from '../theme/ThemeToggle'
import { isSupportedLocale } from '../types'

const sections = [
  { to: '/', label: 'overview', icon: LayoutDashboard, permission: 'admin-panel:view' },
  { to: '/words', label: 'words', icon: BookOpen, permission: 'word:get-all' },
  { to: '/learning', label: 'learning', icon: GraduationCap, permission: 'admin-panel:view' },
  { to: '/users', label: 'users', icon: Users, permission: 'user:get-all' },
  { to: '/administrators', label: 'administrators', icon: ShieldCheck, permission: 'user:get-all' },
  { to: '/roles', label: 'roles', icon: KeyRound, permission: 'role:get-all' },
  { to: '/audit-logs', label: 'auditLogs', icon: ScrollText, permission: 'audit-log:get-all' },
  { to: '/settings', label: 'settings', icon: Settings2, permission: 'setting:get-all' },
] as const satisfies { to: string; label: string; icon: LucideIcon; permission: string }[]

/** Sections whose name is written here. All other pages write their own heading. */
const plainHeadings = new Set<string>(['administrators', 'roles', 'settings'])

export function AdminShell() {
  return getAuthSession() ? <Shell /> : <Navigate replace to="/login" />
}

function Shell() {
  const { i18n, t } = useTranslation()
  const [menuOpen, setMenuOpen] = useState(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const { can, isSuperAdmin, me, query } = useAdminAccess()
  const settings = useQuery({
    queryKey: ['public-settings'],
    queryFn: ({ signal }) => publicApi.settings(signal),
    staleTime: 5 * 60_000,
    retry: false,
  })
  const active = i18n.resolvedLanguage ?? i18n.language
  const locale = isSupportedLocale(active) ? active : 'uz'
  const visible = sections.filter((section) => can(section.permission))

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  function signOut() {
    clearAuthSession()
    queryClient.clear()
    navigate('/login', { replace: true })
  }

  let content
  if (query.isPending) content = <Loading label={t('common.loading')} />
  else if (query.isError) {
    content = (
      <GlassCard className="content-card">
        <ErrorState
          description={errorMessage(query.error)}
          onRetry={() => void query.refetch()}
          title={t('sa.errors.loadAccess')}
        />
      </GlassCard>
    )
  } else if (visible.length === 0) {
    content = (
      <GlassCard className="content-card">
        <ErrorState description={t('sa.errors.noAccessBody')} title={t('sa.errors.noAccess')} />
      </GlassCard>
    )
  } else {
    content = (
      <Suspense fallback={<Loading label={t('common.loading')} />}>
        <Outlet />
      </Suspense>
    )
  }
  const current = [...sections].reverse().find((s) => (s.to === '/' ? pathname === '/' : pathname.startsWith(s.to)))

  return (
    <div className="app-shell">
      {menuOpen && (
        <button aria-label={t('layout.closeMenu')} className="mobile-scrim" onClick={() => setMenuOpen(false)} type="button" />
      )}
      <aside className={`sidebar${menuOpen ? ' sidebar--open' : ''}`} id="admin-navigation">
        <Link aria-label={t('brand')} className="brand-lockup" onClick={() => setMenuOpen(false)} to="/">
          <img alt="" className="brand-lockup__mark" height="40" src={pearlMark} width="40" />
          <span className="brand-lockup__text">
            <strong>{settings.data?.appName || t('brand')}</strong>
            <span>{t('login.title')}</span>
          </span>
        </Link>
        <nav aria-label={t('sa.sections')} className="sidebar__nav">
          {visible.map(({ icon: Icon, label, to }) => (
            <NavLink
              className={({ isActive }) => `nav-link${isActive ? ' nav-link--active' : ''}`}
              end={to === '/'}
              key={to}
              onClick={() => setMenuOpen(false)}
              to={to}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <m.span
                      className="nav-link__marker"
                      layoutId="nav-marker"
                      transition={{ damping: 32, stiffness: 420, type: 'spring' }}
                    />
                  )}
                  <Icon aria-hidden="true" size={19} strokeWidth={1.8} />
                  <span>{t(`sa.tabs.${label}`)}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <div className="topbar__leading">
            <button
              aria-controls="admin-navigation"
              aria-expanded={menuOpen}
              aria-label={menuOpen ? t('layout.closeMenu') : t('layout.openMenu')}
              className="icon-button mobile-menu-toggle"
              onClick={() => setMenuOpen((open) => !open)}
              type="button"
            >
              {menuOpen ? <X aria-hidden="true" size={20} /> : <Menu aria-hidden="true" size={20} />}
            </button>
            <span className="sa-role-pill">
              {me && <strong>@{me.username}</strong>}
              {isSuperAdmin ? t('sa.signedInAsSuper') : t('sa.signedInAsAdmin')}
            </span>
          </div>
          <div className="topbar__actions">
            {settings.data?.maintenanceMode && (
              <span className="sa-maintenance-pill">{t('sa.maintenanceActive')}</span>
            )}
            <div className="topbar__language">
              <Select
                className="language-select"
                label={t('layout.language')}
                onChange={(event) => chooseLocale(event.target.value)}
                options={[
                  { value: 'uz', label: t('common.languageUz') },
                  { value: 'en', label: t('common.languageEn') },
                  { value: 'ru', label: t('common.languageRu') },
                ]}
                value={locale}
              />
            </div>
            <ThemeToggle />
            <button aria-label={t('sa.signOut')} className="icon-button" onClick={signOut} title={t('sa.signOut')} type="button">
              <LogOut aria-hidden="true" size={18} />
            </button>
          </div>
        </header>
        <main className="main-content" key={pathname}>
          <div className="sa-shell">
            {current && plainHeadings.has(current.label) && <h1 className="page-heading__title">{t(`sa.tabs.${current.label}`)}</h1>}
            {content}
          </div>
        </main>
      </div>
    </div>
  )
}

import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { lazy, useEffect } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import { MotionProvider } from './components/motion/MotionProvider'
import { ToastProvider } from './components/ui/Toast'
import i18n, { getStoredLocale, showLocale } from './i18n'
import { isSupportedLocale } from './i18n/locales'
import { AdminShell } from './layout/AdminShell'
import { LoginPage } from './pages/LoginPage'
import { publicApi } from './services/admin'
import { ApiError, NetworkError } from './services/http'

const Overview = lazy(() => import('./pages/AdminOverviewPage').then((m) => ({ default: m.AdminOverviewPage })))
const Learning = lazy(() => import('./pages/AdminLearningPage').then((m) => ({ default: m.AdminLearningPage })))
const UsersPage = lazy(() => import('./pages/AdminUsersPage').then((m) => ({ default: m.AdminUsersPage })))
const UserDetail = lazy(() => import('./pages/AdminUserDetailPage').then((m) => ({ default: m.AdminUserDetailPage })))
const WordsPage = lazy(() => import('./pages/AdminWordsPage').then((m) => ({ default: m.AdminWordsPage })))
const WordPage = lazy(() => import('./pages/AdminWordPage').then((m) => ({ default: m.AdminWordPage })))
const Administrators = lazy(() => import('./pages/AdminAdministratorsPage').then((m) => ({ default: m.AdminAdministratorsPage })))
const Roles = lazy(() => import('./pages/AdminRolesPage').then((m) => ({ default: m.AdminRolesPage })))
const AuditLogs = lazy(() => import('./pages/AdminAuditLogsPage').then((m) => ({ default: m.AdminAuditLogsPage })))
const SettingsPage = lazy(() => import('./pages/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage })))

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    path: '/',
    element: <AdminShell />,
    children: [
      { index: true, element: <Overview /> },
      { path: 'words', element: <WordsPage /> },
      { path: 'words/:id', element: <WordPage /> },
      { path: 'learning', element: <Learning /> },
      { path: 'users', element: <UsersPage /> },
      { path: 'users/:id', element: <UserDetail /> },
      { path: 'administrators', element: <Administrators /> },
      { path: 'roles', element: <Roles /> },
      { path: 'audit-logs', element: <AuditLogs /> },
      { path: 'settings', element: <SettingsPage /> },
    ],
  },
  { path: '*', element: <Navigate replace to="/" /> },
])

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: (count, error) =>
        count < 1 && (error instanceof NetworkError || (error instanceof ApiError && error.status >= 500)),
    },
    mutations: { retry: 0 },
  },
})

/** Applies the platform's default language until the admin picks their own. */
function PlatformLocale() {
  const { data } = useQuery({
    queryKey: ['public-settings'],
    queryFn: ({ signal }) => publicApi.settings(signal),
    staleTime: 5 * 60_000,
    retry: false,
  })
  const locale = data?.defaultLocale
  useEffect(() => {
    if (locale && isSupportedLocale(locale) && !getStoredLocale() && i18n.language !== locale) void showLocale(locale)
  }, [locale])
  return null
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <PlatformLocale />
      <MotionProvider>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </MotionProvider>
    </QueryClientProvider>
  )
}

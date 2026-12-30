import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { adminApi, hasPermission } from '../services/admin'
import type { AdminRole, UserListParams, UserStatus } from '../services/admin'
import { getAuthSession, updateSessionAccess } from '../services/auth-session'
import { ApiError, NetworkError } from '../services/http'
import { intlLocale } from '../i18n/locales'
import { namesOf } from '../lib/calendar'

/** Current user's live access, refreshed from the server. */
export function useAdminAccess() {
  const session = getAuthSession()
  const query = useQuery({
    queryKey: ['admin-me'],
    queryFn: ({ signal }) => adminApi.me(signal),
    enabled: Boolean(session),
    staleTime: 60_000,
  })

  useEffect(() => {
    if (query.data) {
      updateSessionAccess(query.data.permissions, query.data.isSuperAdmin)
    }
  }, [query.data])

  const permissions = query.data?.permissions ?? session?.permissions ?? []
  return {
    query,
    me: query.data?.user ?? null,
    isSuperAdmin: query.data?.isSuperAdmin ?? session?.isSuperAdmin ?? false,
    can: (permission: string) => hasPermission(permissions, permission),
  }
}

export function useErrorMessage() {
  const { i18n, t } = useTranslation()
  return (error: unknown): string => {
    if (error instanceof NetworkError) return t('sa.errors.network')
    if (error instanceof ApiError) {
      if (error.status >= 500) return t('sa.errors.server')
      // The server writes in English; the messages people meet have their own texts.
      const shortest = /^Password must be at least (\d+)/.exec(error.message)?.[1]
      if (shortest) return t('sa.errors.passwordShort', { count: Number(shortest) })
      if (/username already exists/.test(error.message)) return t('sa.errors.usernameTaken')
      if (/active Super Admin must remain/.test(error.message)) return t('sa.errors.lastSuperAdmin')
      if (i18n.language === 'en') return error.message
      if (error.status === 403) return t('sa.errors.forbidden')
      if (error.status === 404) return t('sa.errors.notFound')
      return error.message
    }
    return error instanceof Error ? error.message : t('sa.errors.generic')
  }
}

const clock = (value: Date) =>
  `${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`

export function useFormatters() {
  const { i18n, t } = useTranslation()
  // Browsers commonly ship without these languages and would print "2026 M12 22".
  const names = namesOf(i18n.language)
  const locale = intlLocale(i18n.language)
  const dateTime = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' })
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' })
  const number = new Intl.NumberFormat(locale)
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  const ownDay = (value: Date) => names && `${value.getDate()}${names.joint}${names.months[value.getMonth()]}`
  const formatDate = (value: Date) =>
    names ? `${ownDay(value)}${names.joint === '-' ? ',' : ''} ${value.getFullYear()}` : date.format(value)
  return {
    dateTime: (value: string | null | undefined) => {
      if (!value) return '—'
      const parsed = new Date(value)
      return names ? `${formatDate(parsed)}, ${clock(parsed)}` : dateTime.format(parsed)
    },
    date: (value: string | null | undefined) => (value ? formatDate(new Date(value)) : '—'),
    time: (value: string) => clock(new Date(value)),
    /** Today, yesterday or the date. */
    day: (value: string) => {
      const parsed = new Date(value)
      const now = new Date()
      const midnight = (moment: Date) => new Date(moment.getFullYear(), moment.getMonth(), moment.getDate()).getTime()
      const past = Math.round((midnight(now) - midnight(parsed)) / 86_400_000)
      return past === 0 ? t('sa.audit.today') : past === 1 ? t('sa.audit.yesterday') : formatDate(parsed)
    },
    /** Day and month only, for chart axes. */
    shortDate: (value: string) => {
      const parsed = new Date(value)
      return ownDay(parsed) ?? new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(parsed)
    },
    number: (value: number) => number.format(value),
    ago: (value: string | null | undefined) => {
      if (!value) return '—'
      const seconds = (new Date(value).getTime() - Date.now()) / 1000
      const units: [Intl.RelativeTimeFormatUnit, number][] = [
        ['year', 31_536_000],
        ['month', 2_592_000],
        ['day', 86_400],
        ['hour', 3_600],
        ['minute', 60],
      ]
      for (const [unit, size] of units) {
        if (Math.abs(seconds) < size) continue
        const amount = Math.round(seconds / size)
        return names
          ? `${Math.abs(amount)} ${names.units[unit]} ${amount < 0 ? names.before : names.after}`
          : relative.format(amount, unit)
      }
      return names ? names.now : relative.format(0, 'second')
    },
  }
}

export function initials(firstName: string, lastName: string) {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase() || '?'
}

/** Changes to words and to the lists they are built from, e.g. "translation.update". */
export const isContentAction = (action: string) =>
  !/^(auth|user|role|permission|settings|security)\./.test(action) && /^[a-z-]+\.(create|update|delete)$/.test(action)

/** Translates an audit action key like "user.status.change", with a fallback. */
export function useActionLabel() {
  const { t } = useTranslation()
  return (action: string) => {
    const [resource, operation] = action.split('.')
    if (isContentAction(action)) {
      return t(`logs.operation.${operation}`, { item: t(`logs.resource.${resource}`), defaultValue: action })
    }
    return t(`sa.actions.${action.replaceAll('.', '_')}`, { defaultValue: action })
  }
}

export const SORTS = ['createdAt', 'username', 'lastLoginAt', 'name'] as const
export const STATUSES = ['active', 'inactive', 'suspended'] as const

/** Reads and writes list filters in the URL query string. */
export function useListParams() {
  const [params, setParams] = useSearchParams()
  const sort = params.get('sort')
  const status = params.get('status')
  const value: UserListParams = {
    search: params.get('search') ?? undefined,
    roleId: Number(params.get('roleId')) || undefined,
    status: STATUSES.includes(status as UserStatus) ? (status as UserStatus) : undefined,
    page: Math.max(1, Number(params.get('page')) || 1),
    sort: SORTS.includes(sort as (typeof SORTS)[number]) ? (sort as UserListParams['sort']) : 'createdAt',
    order: params.get('order') === 'asc' ? 'asc' : 'desc',
  }
  const update = (patch: Partial<UserListParams>) => {
    const next = { ...value, page: 1, ...patch }
    const search = new URLSearchParams()
    for (const [key, item] of Object.entries(next)) {
      if (item !== undefined && item !== '' && !(key === 'page' && item === 1)) search.set(key, String(item))
    }
    setParams(search, { replace: true })
  }
  return [value, update] as const
}

export function useDebounced<T>(value: T, delay = 300) {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(timer)
  }, [value, delay])
  return debounced
}

export function canAssignRoleFor(isSuperAdmin: boolean, canManageAdmins: boolean) {
  return (role: AdminRole) => {
    if (role.isSuperAdmin) return isSuperAdmin
    if (role.isAdministrator) return canManageAdmins
    return true
  }
}

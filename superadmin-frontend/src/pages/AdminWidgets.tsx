import { Ban, Check, ChevronLeft, ChevronRight, Pause, X } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { useId } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { RoleSummary, UserStatus } from '../services/admin'
import { Button } from '../components/ui/Button'
import { cn } from '../lib/cn'
import { initials } from './admin-utils'

const statusIcon = { active: Check, inactive: Pause, suspended: Ban }

/** A state in colour, with an icon and a word. A change of state is seen: the new badge takes the place of the old. */
export function UserStatusBadge({ count, status }: { status: UserStatus; count?: number }) {
  const { t } = useTranslation()
  const Icon = statusIcon[status]
  return (
    <AnimatePresence initial={false} mode="popLayout">
      <m.span
        animate={{ opacity: 1, scale: 1 }}
        className={`sa-badge sa-badge--${status}`}
        exit={{ opacity: 0, scale: 0.8 }}
        initial={{ opacity: 0, scale: 0.8 }}
        key={status}
        transition={{ damping: 22, stiffness: 420, type: 'spring' }}
      >
        <Icon aria-hidden="true" size={14} strokeWidth={2.6} />
        {t(`sa.status.${status}`)}
        {count !== undefined && <b>{count}</b>}
      </m.span>
    </AnimatePresence>
  )
}

/** Whether something worked or was allowed. */
export function ResultBadge({ children, good }: { good: boolean; children: ReactNode }) {
  const Icon = good ? Check : X
  return (
    <span className={`sa-badge sa-badge--${good ? 'active' : 'suspended'}`}>
      <Icon aria-hidden="true" size={14} strokeWidth={2.6} />
      {children}
    </span>
  )
}

export function RoleChips({ roles, empty }: { roles: RoleSummary[]; empty?: string }) {
  if (roles.length === 0) return <span className="sa-muted">{empty ?? '—'}</span>
  return (
    <span className="sa-chips">
      {roles.map((role) => (
        <span
          className={cn(
            'sa-chip',
            role.title.toLowerCase() === 'super admin' && 'sa-chip--super',
            role.title.toLowerCase() === 'administrator' && 'sa-chip--admin',
          )}
          key={role.id}
        >
          {role.title}
        </span>
      ))}
    </span>
  )
}

export function UserIdentity({
  firstName,
  lastName,
  to,
  username,
}: {
  firstName: string
  lastName: string
  username: string
  /** Makes the name a link. */
  to?: string
}) {
  const content = (
    <>
      <span aria-hidden="true" className="sa-avatar">
        {initials(firstName, lastName)}
      </span>
      <span className="sa-identity__text">
        <strong>
          {firstName} {lastName}
        </strong>
        <span><bdi>@{username}</bdi></span>
      </span>
    </>
  )
  return to ? <Link className="sa-identity" to={to}>{content}</Link> : <span className="sa-identity">{content}</span>
}

export function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
}: {
  page: number
  pageSize: number
  total: number
  onPageChange: (page: number) => void
}) {
  const { t } = useTranslation()
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1
  const to = Math.min(total, page * pageSize)
  return (
    <nav aria-label={t('sa.table.pagination')} className="sa-pagination">
      <span>{t('sa.table.range', { from, to, total })}</span>
      <div className="sa-pagination__controls">
        <Button
          aria-label={t('sa.table.previous')}
          className="icon-button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          type="button"
          variant="ghost"
        >
          <ChevronLeft aria-hidden="true" size={17} />
        </Button>
        <span className="sa-pagination__page">{t('sa.table.pageOf', { page, pages })}</span>
        <Button
          aria-label={t('sa.table.next')}
          className="icon-button"
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
          type="button"
          variant="ghost"
        >
          <ChevronRight aria-hidden="true" size={17} />
        </Button>
      </div>
    </nav>
  )
}

export function Toggle({
  checked,
  label,
  description,
  onChange,
  disabled,
}: {
  checked: boolean
  label: string
  description?: string
  onChange: (checked: boolean) => void
  disabled?: boolean
}) {
  const id = useId()
  return (
    <div className="sa-toggle">
      <span className="sa-toggle__text">
        <label htmlFor={id}>{label}</label>
        {description && <span>{description}</span>}
      </span>
      <button
        aria-checked={checked}
        className={cn('sa-switch', checked && 'sa-switch--on')}
        disabled={disabled}
        id={id}
        onClick={() => onChange(!checked)}
        role="switch"
        type="button"
      >
        <span aria-hidden="true" />
      </button>
    </div>
  )
}

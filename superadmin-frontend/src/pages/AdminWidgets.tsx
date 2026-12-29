import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import type { RoleSummary, UserStatus } from '../services/admin'
import { Button } from '../components/ui/Button'
import { cn } from '../lib/cn'
import { initials } from './admin-utils'

export function UserStatusBadge({ status }: { status: UserStatus }) {
  const { t } = useTranslation()
  return (
    <span className={`sa-badge sa-badge--${status}`}>
      <span aria-hidden="true" className="sa-badge__dot" />
      {t(`sa.status.${status}`)}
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
  username,
}: {
  firstName: string
  lastName: string
  username: string
}) {
  return (
    <span className="sa-identity">
      <span aria-hidden="true" className="sa-avatar">
        {initials(firstName, lastName)}
      </span>
      <span className="sa-identity__text">
        <strong>
          {firstName} {lastName}
        </strong>
        <span>@{username}</span>
      </span>
    </span>
  )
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

/** Small dependency-free line/area chart. */
export function LineChart({
  points,
  label,
  formatX,
}: {
  points: { x: string; y: number }[]
  label: string
  formatX: (x: string) => string
}) {
  const width = 640
  const height = 200
  const pad = { top: 16, right: 12, bottom: 26, left: 36 }
  const max = Math.max(1, ...points.map((p) => p.y))
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const step = points.length > 1 ? innerW / (points.length - 1) : 0
  const coords = points.map((p, i) => ({
    x: pad.left + i * step,
    y: pad.top + innerH - (p.y / max) * innerH,
  }))
  const line = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ')
  const area = coords.length
    ? `${line} L${coords.at(-1)!.x.toFixed(1)},${pad.top + innerH} L${pad.left},${pad.top + innerH} Z`
    : ''
  const ticks = [...new Set([0, Math.round(max / 2), max])]
  const labelEvery = Math.max(1, Math.ceil(points.length / 6))

  return (
    <svg aria-label={label} className="sa-chart" role="img" viewBox={`0 0 ${width} ${height}`}>
      <title>{label}</title>
      {ticks.map((tick) => {
        const y = pad.top + innerH - (tick / max) * innerH
        return (
          <g key={tick}>
            <line className="sa-chart__grid" x1={pad.left} x2={width - pad.right} y1={y} y2={y} />
            <text className="sa-chart__axis" textAnchor="end" x={pad.left - 8} y={y + 3}>
              {tick}
            </text>
          </g>
        )
      })}
      <path className="sa-chart__area" d={area} />
      <path className="sa-chart__line" d={line} />
      {coords.map((c, i) => (
        <g key={c.x}>
          <circle className="sa-chart__dot" cx={c.x} cy={c.y} r={2.6}>
            <title>{`${formatX(points[i].x)}: ${points[i].y}`}</title>
          </circle>
          {i % labelEvery === 0 && (
            <text className="sa-chart__axis" textAnchor="middle" x={c.x} y={height - 6}>
              {formatX(points[i].x)}
            </text>
          )}
        </g>
      ))}
    </svg>
  )
}

/** Stacked two-series bar chart (e.g. succeeded vs failed events). */
export function BarChart({
  bars,
  label,
  formatX,
  seriesLabels,
}: {
  bars: { x: string; a: number; b: number }[]
  label: string
  formatX: (x: string) => string
  seriesLabels: [string, string]
}) {
  const width = 640
  const height = 200
  const pad = { top: 16, right: 12, bottom: 26, left: 36 }
  const max = Math.max(1, ...bars.map((bar) => bar.a + bar.b))
  const innerW = width - pad.left - pad.right
  const innerH = height - pad.top - pad.bottom
  const slot = innerW / Math.max(1, bars.length)
  const barW = Math.min(26, slot * 0.6)
  const labelEvery = Math.max(1, Math.ceil(bars.length / 7))
  return (
    <figure className="sa-chart-figure">
      <svg aria-label={label} className="sa-chart" role="img" viewBox={`0 0 ${width} ${height}`}>
        <title>{label}</title>
        {[...new Set([0, Math.round(max / 2), max])].map((tick) => {
          const y = pad.top + innerH - (tick / max) * innerH
          return (
            <g key={tick}>
              <line className="sa-chart__grid" x1={pad.left} x2={width - pad.right} y1={y} y2={y} />
              <text className="sa-chart__axis" textAnchor="end" x={pad.left - 8} y={y + 3}>
                {tick}
              </text>
            </g>
          )
        })}
        {bars.map((bar, i) => {
          const x = pad.left + i * slot + (slot - barW) / 2
          const hA = (bar.a / max) * innerH
          const hB = (bar.b / max) * innerH
          const base = pad.top + innerH
          return (
            <g key={bar.x}>
              <title>{`${formatX(bar.x)} — ${seriesLabels[0]}: ${bar.a}, ${seriesLabels[1]}: ${bar.b}`}</title>
              <rect className="sa-chart__bar" height={hA} rx={3} width={barW} x={x} y={base - hA} />
              <rect className="sa-chart__bar sa-chart__bar--alt" height={hB} rx={3} width={barW} x={x} y={base - hA - hB} />
              {i % labelEvery === 0 && (
                <text className="sa-chart__axis" textAnchor="middle" x={x + barW / 2} y={height - 6}>
                  {formatX(bar.x)}
                </text>
              )}
            </g>
          )
        })}
      </svg>
      <figcaption className="sa-legend">
        <span><i className="sa-legend__swatch" />{seriesLabels[0]}</span>
        <span><i className="sa-legend__swatch sa-legend__swatch--alt" />{seriesLabels[1]}</span>
      </figcaption>
    </figure>
  )
}

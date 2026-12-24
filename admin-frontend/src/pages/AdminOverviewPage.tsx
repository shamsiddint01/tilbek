import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  BadgeCheck,
  Bell,
  CircleDollarSign,
  Info,
  LogIn,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ChartCard } from '../components/ui/ChartCard'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { GlassCard } from '../components/ui/GlassCard'
import { Loading } from '../components/ui/Loading'
import { StatCard } from '../components/ui/StatCard'
import { usePageTitle } from '../hooks/usePageTitle'
import { adminApi } from '../services/admin'
import { RequirePermission } from '../layout/RequirePermission'
import { BarChart, LineChart, RoleChips, UserIdentity, UserStatusBadge } from './AdminWidgets'
import { useActionLabel, useErrorMessage, useFormatters } from './admin-utils'

const severityIcon = { info: Info, warning: AlertTriangle, critical: ShieldAlert }

export function AdminOverviewPage() {
  return (
    <RequirePermission permission="admin-panel:view">
      <Overview />
    </RequirePermission>
  )
}

function Overview() {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const errorMessage = useErrorMessage()
  const actionLabel = useActionLabel()
  usePageTitle(t('sa.tabs.overview'))

  const query = useQuery({
    queryKey: ['admin-overview'],
    queryFn: ({ signal }) => adminApi.overview(signal),
    refetchInterval: 60_000,
  })

  if (query.isPending) return <Loading label={t('common.loading')} />
  if (query.isError) {
    return (
      <GlassCard className="content-card">
        <ErrorState
          description={errorMessage(query.error)}
          onRetry={() => void query.refetch()}
          title={t('common.loadError')}
        />
      </GlassCard>
    )
  }

  const { stats, commerce } = query.data

  return (
    <div className="sa-page">
      <div className="sa-stat-grid">
        <StatCard
          caption={t('sa.overview.newThisWeek', { count: stats.newUsers7d })}
          icon={Users}
          label={t('sa.overview.totalUsers')}
          value={fmt.number(stats.totalUsers)}
        />
        <StatCard
          caption={t('sa.overview.signedInThisWeek', { count: stats.activeLast7d })}
          icon={BadgeCheck}
          label={t('sa.overview.activeUsers')}
          tone="green"
          value={fmt.number(stats.activeUsers)}
        />
        <StatCard
          caption={t('sa.overview.superAdmins', { count: stats.superAdmins })}
          icon={ShieldCheck}
          label={t('sa.overview.administrators')}
          tone="purple"
          value={fmt.number(stats.administrators)}
        />
        <StatCard
          caption={t('sa.overview.failedLogins', { count: stats.failedLogins24h })}
          icon={LogIn}
          label={t('sa.overview.logins24h')}
          tone="cyan"
          value={fmt.number(stats.logins24h)}
        />
        <StatCard
          caption={commerce.applicable ? undefined : t('sa.overview.notApplicableHint')}
          icon={CircleDollarSign}
          label={t('sa.overview.transactions')}
          value={commerce.applicable ? fmt.number(commerce.transactions ?? 0) : t('sa.overview.notApplicable')}
        />
      </div>

      <div className="sa-grid sa-grid--wide">
        <ChartCard eyebrow={t('sa.overview.last30Days')} icon={<UserPlus size={18} />} title={t('sa.overview.userGrowth')}>
          <LineChart
            formatX={fmt.shortDate}
            label={t('sa.overview.userGrowth')}
            points={query.data.userGrowth.map((row) => ({ x: row.day, y: row.total }))}
          />
          <p className="sa-muted sa-chart-note">
            {t('sa.overview.growthNote', { count: stats.newUsers30d })}
          </p>
        </ChartCard>

        <ChartCard eyebrow={t('sa.overview.now')} icon={<Bell size={18} />} title={t('sa.overview.notifications')} tone="cyan">
          {query.data.notifications.length === 0 ? (
            <p className="sa-muted">{t('sa.notifications.none')}</p>
          ) : (
            <ul className="sa-notifications">
              {query.data.notifications.map((item) => {
                const Icon = severityIcon[item.severity]
                const body = (
                  <>
                    <Icon aria-hidden="true" size={17} />
                    <span>
                      <strong>{t(`sa.notifications.${item.title}.title`)}</strong>
                      <span>
                        {t(`sa.notifications.${item.title}.body`, {
                          count: Number(item.message) || 0,
                          message: item.message,
                        })}
                      </span>
                    </span>
                  </>
                )
                return (
                  <li className={`sa-notification sa-notification--${item.severity}`} key={item.id}>
                    {item.link ? <Link to={item.link}>{body}</Link> : <div>{body}</div>}
                  </li>
                )
              })}
            </ul>
          )}
        </ChartCard>
      </div>

      <div className="sa-grid">
        <ChartCard eyebrow={t('sa.overview.last14Days')} title={t('sa.overview.systemActivity')}>
          <BarChart
            bars={query.data.activity.map((row) => ({ x: row.day, a: row.succeeded, b: row.failed }))}
            formatX={fmt.shortDate}
            label={t('sa.overview.systemActivity')}
            seriesLabels={[t('sa.overview.succeeded'), t('sa.overview.failed')]}
          />
        </ChartCard>
        <ChartCard eyebrow={t('sa.overview.distribution')} title={t('sa.overview.usersByRole')} tone="cyan">
          <ul className="sa-bars">
            {query.data.roleBreakdown.map((role) => {
              const share = stats.totalUsers ? Math.round((role.users / stats.totalUsers) * 100) : 0
              return (
                <li key={role.id}>
                  <span className="sa-bars__label">
                    <span>{role.title}</span>
                    <span>{fmt.number(role.users)}</span>
                  </span>
                  <span className="sa-bars__track" aria-hidden="true">
                    <span style={{ width: `${share}%` }} />
                  </span>
                </li>
              )
            })}
            <li>
              <span className="sa-bars__label">
                <span>{t('sa.overview.statusBreakdown')}</span>
                <span>
                  {t('sa.status.inactive')}: {stats.inactiveUsers} · {t('sa.status.suspended')}: {stats.suspendedUsers}
                </span>
              </span>
            </li>
          </ul>
        </ChartCard>
      </div>

      <div className="sa-grid">
        <GlassCard className="sa-card">
          <div className="sa-card__head">
            <h2>{t('sa.overview.recentRegistrations')}</h2>
            <Link className="sa-link" to="/users">{t('sa.overview.viewAll')}</Link>
          </div>
          {query.data.recentRegistrations.length === 0 ? (
            <EmptyState description="" icon={<Users size={20} />} title={t('sa.users.empty')} />
          ) : (
            <ul className="sa-list">
              {query.data.recentRegistrations.map((user) => (
                <li key={user.id}>
                  <Link className="sa-list__row" to={`/users/${user.id}`}>
                    <UserIdentity {...user} />
                    <span className="sa-list__meta">
                      <RoleChips roles={user.roles} />
                      <UserStatusBadge status={user.status} />
                      <span className="sa-muted">{fmt.ago(user.createdAt)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>

        <GlassCard className="sa-card">
          <div className="sa-card__head">
            <h2>{t('sa.overview.recentActivity')}</h2>
            <Link className="sa-link" to="/audit-logs">{t('sa.overview.viewAll')}</Link>
          </div>
          {query.data.recentActivity.length === 0 ? (
            <p className="sa-muted">{t('sa.audit.empty')}</p>
          ) : (
            <ul className="sa-timeline">
              {query.data.recentActivity.map((entry) => (
                <li className={entry.success ? '' : 'sa-timeline--failed'} key={entry.id}>
                  <span aria-hidden="true" className="sa-timeline__dot" />
                  <span>
                    <strong>{actionLabel(entry.action)}</strong>
                    <span className="sa-muted">
                      {entry.actorUsername ? `@${entry.actorUsername}` : t('sa.audit.system')}
                      {entry.targetLabel ? ` → ${entry.targetLabel}` : ''} · {fmt.ago(entry.createdAt)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>
      </div>

      <p className="sa-muted sa-footnote">
        {t('sa.overview.generatedAt', { time: fmt.dateTime(query.data.generatedAt) })}
      </p>
    </div>
  )
}

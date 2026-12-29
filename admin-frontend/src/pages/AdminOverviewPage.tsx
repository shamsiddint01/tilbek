import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, Info, ShieldAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import pearl from '../assets/pearl/pearl-dark.webp'
import { CountUp } from '../components/motion/CountUp'
import { ErrorState } from '../components/ui/ErrorState'
import { GlassCard } from '../components/ui/GlassCard'
import { SkeletonBlock } from '../components/ui/Skeleton'
import { usePageTitle } from '../hooks/usePageTitle'
import { adminApi } from '../services/admin'
import { RequirePermission } from '../layout/RequirePermission'
import { ActivityList } from './ActivityList'
import { RoleChips, UserIdentity, UserStatusBadge } from './AdminWidgets'
import { BarChart, ChartLegend, LineChart } from './charts'
import { useAdminAccess, useErrorMessage, useFormatters } from './admin-utils'

const severityIcon = { info: Info, warning: AlertTriangle, critical: ShieldAlert }

export function AdminOverviewPage() {
  return (
    <RequirePermission permission="admin-panel:view">
      <Overview />
    </RequirePermission>
  )
}

/** A number on the pearl. It leads to its list when the admin may open it. */
function Count({ caption, label, to, value }: { label: string; value: number; caption: string; to?: string }) {
  const content = (
    <>
      <span>{label}</span>
      <strong><CountUp value={value} /></strong>
      <small>{caption}</small>
    </>
  )
  return <li>{to ? <Link to={to}>{content}</Link> : <div>{content}</div>}</li>
}

function Panel({ action, children, note, title }: { title: string; note?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <GlassCard className="sa-card">
      <div className="sa-card__head">
        <div>
          <h2>{title}</h2>
          {note && <p className="sa-muted sa-card__note">{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </GlassCard>
  )
}

function Overview() {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const errorMessage = useErrorMessage()
  const { can } = useAdminAccess()
  usePageTitle(t('sa.tabs.overview'))

  const query = useQuery({
    queryKey: ['admin-overview'],
    queryFn: ({ signal }) => adminApi.overview(signal),
    refetchInterval: 60_000,
  })

  if (query.isError && !query.data) {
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

  const data = query.data
  const seesUsers = can('user:get-all')
  const seesLogs = can('audit-log:get-all')
  const results: [string, string] = [t('sa.overview.succeeded'), t('sa.overview.failed')]

  return (
    <div className="sa-page">
      <section className="ov-hero">
        <img alt="" className="ov-hero__pearl" src={pearl} />
        <div>
          <h1 className="page-heading__title">{t('sa.tabs.overview')}</h1>
          <p>{data ? t('sa.overview.generatedAt', { time: fmt.dateTime(data.generatedAt) }) : t('common.loading')}</p>
        </div>
        {data && (
          <ul className="ov-counts">
            <Count
              caption={t('sa.overview.newThisWeek', { count: data.stats.newUsers7d })}
              label={t('sa.overview.totalUsers')}
              to={seesUsers ? '/users' : undefined}
              value={data.stats.totalUsers}
            />
            <Count
              caption={t('sa.overview.signedInThisWeek', { count: data.stats.activeLast7d })}
              label={t('sa.overview.activeUsers')}
              to={seesUsers ? '/users?status=active' : undefined}
              value={data.stats.activeUsers}
            />
            <Count
              caption={t('sa.overview.failedLogins', { count: data.stats.failedLogins24h })}
              label={t('sa.overview.logins24h')}
              to={seesLogs ? '/audit-logs?action=auth.login.success' : undefined}
              value={data.stats.logins24h}
            />
            <Count
              caption={t('sa.overview.superAdmins', { count: data.stats.superAdmins })}
              label={t('sa.overview.administrators')}
              value={data.stats.administrators}
            />
          </ul>
        )}
      </section>

      {!data ? (
        <div className="sa-grid sa-grid--wide"><SkeletonBlock label={t('common.loading')} /><SkeletonBlock /></div>
      ) : (
        <>
          <div className="sa-grid sa-grid--wide">
            <Panel note={t('sa.overview.growthNote', { count: data.stats.newUsers30d })} title={t('sa.overview.userGrowth')}>
              <LineChart
                formatX={fmt.shortDate}
                label={t('sa.overview.userGrowth')}
                points={data.userGrowth.map((row) => ({ x: row.day, y: row.total }))}
                unit={t('sa.overview.people')}
              />
            </Panel>
            <Panel title={t('sa.overview.notifications')}>
              {data.notifications.length === 0 ? (
                <p className="sa-muted">{t('sa.notifications.none')}</p>
              ) : (
                <ul className="sa-notifications">
                  {data.notifications.map((item) => {
                    const Icon = severityIcon[item.severity]
                    const body = (
                      <>
                        <i aria-hidden="true" className="sa-dot-icon"><Icon size={18} /></i>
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
            </Panel>
          </div>

          <div className="sa-grid sa-grid--wide">
            <Panel action={<ChartLegend labels={results} />} note={t('sa.overview.last14Days')} title={t('sa.overview.systemActivity')}>
              <BarChart
                bars={data.activity.map((row) => ({ x: row.day, a: row.succeeded, b: row.failed }))}
                formatX={fmt.shortDate}
                label={t('sa.overview.systemActivity')}
                seriesLabels={results}
              />
            </Panel>
            <Panel title={t('sa.overview.usersByRole')}>
              <ul className="sa-bars">
                {data.roleBreakdown.map((role) => (
                  <li key={role.id}>
                    <span className="sa-bars__label"><span>{role.title}</span><b>{fmt.number(role.users)}</b></span>
                    <span aria-hidden="true" className="sa-bars__track">
                      {role.users > 0 && <span style={{ width: `${(role.users / data.stats.totalUsers) * 100}%` }} />}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="sa-states">
                <UserStatusBadge count={data.stats.activeUsers} status="active" />
                <UserStatusBadge count={data.stats.inactiveUsers} status="inactive" />
                <UserStatusBadge count={data.stats.suspendedUsers} status="suspended" />
              </div>
            </Panel>
          </div>

          <div className="sa-grid">
            <Panel
              action={seesUsers && <Link className="sa-link" to="/users">{t('sa.overview.viewAll')}</Link>}
              title={t('sa.overview.recentRegistrations')}
            >
              {data.recentRegistrations.length === 0 ? (
                <p className="sa-muted">{t('sa.users.empty')}</p>
              ) : (
                <ul className="sa-list">
                  {data.recentRegistrations.map((user) => (
                    <li key={user.id}>
                      <Link className="sa-list__row" to={`/users/${user.id}`}>
                        <UserIdentity {...user} />
                        <span className="sa-list__meta">
                          {user.isAdministrator && <RoleChips roles={user.roles} />}
                          {user.status !== 'active' && <UserStatusBadge status={user.status} />}
                          <span className="sa-muted">{fmt.ago(user.createdAt)}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
            <Panel
              action={seesLogs && <Link className="sa-link" to="/audit-logs">{t('sa.overview.viewAll')}</Link>}
              title={t('sa.overview.recentActivity')}
            >
              <ActivityList entries={data.recentActivity} />
            </Panel>
          </div>
        </>
      )}
    </div>
  )
}

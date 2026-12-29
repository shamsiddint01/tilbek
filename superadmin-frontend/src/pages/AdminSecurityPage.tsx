import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { LockOpen, ShieldAlert, ShieldCheck } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { ErrorState } from '../components/ui/ErrorState'
import { GlassCard } from '../components/ui/GlassCard'
import { Loading } from '../components/ui/Loading'
import { useToast } from '../components/ui/toast-context'
import { usePageTitle } from '../hooks/usePageTitle'
import { RequirePermission } from '../layout/RequirePermission'
import { adminApi } from '../services/admin'
import type { SecurityOverview } from '../services/admin'
import { UserIdentity } from './AdminWidgets'
import { useActionLabel, useErrorMessage, useFormatters } from './admin-utils'

export function AdminSecurityPage() {
  return (
    <RequirePermission permission="admin:manage">
      <Security />
    </RequirePermission>
  )
}

function Security() {
  const { t } = useTranslation()
  const errorMessage = useErrorMessage()
  usePageTitle(t('sa.tabs.security'))
  const query = useQuery({
    queryKey: ['admin-security'],
    queryFn: ({ signal }) => adminApi.security(signal),
    refetchInterval: 60_000,
  })

  if (query.isPending) return <Loading label={t('common.loading')} />
  if (query.isError) {
    return (
      <GlassCard className="content-card">
        <ErrorState description={errorMessage(query.error)} onRetry={() => void query.refetch()} title={t('common.loadError')} />
      </GlassCard>
    )
  }
  const { changes, failedByAddress, failedByName, locked, lockoutMinutes, maxFailedLoginAttempts } = query.data
  const isOn = maxFailedLoginAttempts > 0

  return (
    <div className="sa-page">
      <p className={`sa-notice sa-lock-rule${isOn ? '' : ' sa-lock-rule--off'}`}>
        {isOn ? <ShieldCheck aria-hidden="true" size={18} /> : <ShieldAlert aria-hidden="true" size={18} />}
        <span>
          {isOn ? t('sa.security.rule', { count: maxFailedLoginAttempts, minutes: lockoutMinutes }) : t('sa.security.ruleOff')}{' '}
          <Link className="sa-link" to="/settings">{t('sa.security.change')}</Link>
        </span>
      </p>
      <LockedAccounts locked={locked} />
      <div className="sa-grid">
        <FailureList
          items={failedByAddress.map((row) => ({
            key: row.ipAddress,
            name: <code dir="ltr">{row.ipAddress}</code>,
            note: t('sa.security.names', { count: row.names }),
            ...row,
          }))}
          title={t('sa.security.byAddress')}
        />
        <FailureList
          items={failedByName.map((row) => ({
            key: row.username,
            name: <bdi>{row.username}</bdi>,
            note: row.exists ? null : t('sa.security.unknown'),
            ...row,
          }))}
          title={t('sa.security.byName')}
        />
      </div>
      <Changes changes={changes} />
    </div>
  )
}

function LockedAccounts({ locked }: Pick<SecurityOverview, 'locked'>) {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const toast = useToast()
  const errorMessage = useErrorMessage()
  const queryClient = useQueryClient()
  const unlock = useMutation({
    mutationFn: (user: SecurityOverview['locked'][number]) => adminApi.unlockUser(user.id),
    onSuccess: async (_, user) => {
      toast.success(t('sa.toast.unlocked', { name: user.username }))
      await queryClient.invalidateQueries({ queryKey: ['admin-security'] })
    },
    onError: (error) => toast.error(errorMessage(error)),
  })
  return (
    <GlassCard className="sa-card">
      <div className="sa-card__head"><h2>{t('sa.security.locked')}</h2></div>
      {locked.length === 0 ? (
        <p className="sa-muted">{t('sa.security.lockedNone')}</p>
      ) : (
        <div className="sa-table-wrap">
          <table className="sa-table">
            <thead>
              <tr>
                <th scope="col">{t('sa.table.user')}</th>
                <th scope="col">{t('sa.security.failures')}</th>
                <th scope="col">{t('sa.security.lastTry')}</th>
                <th scope="col">{t('sa.security.addresses')}</th>
                <th scope="col"><span className="sr-only">{t('sa.table.actions')}</span></th>
              </tr>
            </thead>
            <tbody>
              {locked.map((user) => (
                <tr key={user.id}>
                  <td data-label={t('sa.table.user')}>
                    <Link className="sa-user-link" to={`/users/${user.id}`}><UserIdentity {...user} /></Link>
                  </td>
                  <td data-label={t('sa.security.failures')}>{fmt.number(user.failures)}</td>
                  <td data-label={t('sa.security.lastTry')}>
                    <time dateTime={user.lastFailureAt} title={fmt.dateTime(user.lastFailureAt)}>{fmt.ago(user.lastFailureAt)}</time>
                  </td>
                  <td data-label={t('sa.security.addresses')}>
                    {user.isLockedEverywhere ? t('sa.security.everywhere') : <bdi>{user.addresses.join(', ')}</bdi>}
                  </td>
                  <td className="sa-table__actions">
                    <Button
                      loading={unlock.isPending && unlock.variables.id === user.id}
                      onClick={() => unlock.mutate(user)}
                      type="button"
                      variant="secondary"
                    >
                      <LockOpen aria-hidden="true" size={16} />
                      {t('sa.security.unlock')}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </GlassCard>
  )
}

/** Each row opens the matching entries of the audit log. */
function FailureList({
  items,
  title,
}: {
  items: { key: string; name: ReactNode; note: string | null; failures: number; lastAt: string }[]
  title: string
}) {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const most = Math.max(1, ...items.map((item) => item.failures))
  return (
    <GlassCard className="sa-card">
      <div className="sa-card__head">
        <h2>{title}</h2>
        <span className="sa-muted">{t('sa.security.week')}</span>
      </div>
      {items.length === 0 ? (
        <p className="sa-muted">{t('sa.security.noFailures')}</p>
      ) : (
        <ul className="sa-failures">
          {items.map((item) => (
            <li key={item.key}>
              <Link to={`/audit-logs?${new URLSearchParams({ action: 'auth.login.failure', search: item.key })}`}>
                <span className="sa-failures__name">{item.name}</span>
                <strong>{t('sa.security.count', { count: item.failures })}</strong>
                <span aria-hidden="true" className="sa-failures__bar">
                  <span style={{ inlineSize: `${(100 * item.failures) / most}%` }} />
                </span>
                <span className="sa-muted">
                  {item.note && `${item.note} · `}
                  <time dateTime={item.lastAt} title={fmt.dateTime(item.lastAt)}>{fmt.ago(item.lastAt)}</time>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </GlassCard>
  )
}

function Changes({ changes }: Pick<SecurityOverview, 'changes'>) {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const actionLabel = useActionLabel()
  return (
    <GlassCard className="sa-card">
      <div className="sa-card__head">
        <h2>{t('sa.security.changes')}</h2>
        <Link className="sa-link" to="/audit-logs">{t('sa.overview.viewAll')}</Link>
      </div>
      {changes.length === 0 ? (
        <p className="sa-muted">{t('sa.security.changesNone')}</p>
      ) : (
        <ul className="sa-timeline">
          {changes.map((entry) => (
            <li key={entry.id}>
              <span aria-hidden="true" className="sa-timeline__dot" />
              <span>
                <strong>{actionLabel(entry.action)}{entry.targetLabel && <>: <bdi>{entry.targetLabel}</bdi></>}</strong>
                <span className="sa-muted">
                  {entry.actorUsername ? <bdi>@{entry.actorUsername}</bdi> : t('sa.audit.system')}
                  {' · '}
                  <time dateTime={entry.createdAt} title={fmt.dateTime(entry.createdAt)}>{fmt.ago(entry.createdAt)}</time>
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </GlassCard>
  )
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, KeyRound, LogOut, Pencil, ShieldCheck, Trash2, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { ErrorState } from '../components/ui/ErrorState'
import { GlassCard } from '../components/ui/GlassCard'
import { Loading } from '../components/ui/Loading'
import { Select } from '../components/ui/Select'
import { useToast } from '../components/ui/toast-context'
import { usePageTitle } from '../hooks/usePageTitle'
import { adminApi } from '../services/admin'
import { ApiError } from '../services/http'
import { RequirePermission } from '../layout/RequirePermission'
import { RoleChips, UserIdentity, UserStatusBadge } from './AdminWidgets'
import { UserFormModal } from './UserFormModal'
import { availableStatusActions, statusIcons, useUserMutations, useUserPermissions } from './user-actions'
import { canAssignRoleFor, useActionLabel, useAdminAccess, useErrorMessage, useFormatters } from './admin-utils'

export function AdminUserDetailPage() {
  return (
    <RequirePermission permission="user:get-by-id">
      <UserDetail />
    </RequirePermission>
  )
}

function UserDetail() {
  const { t } = useTranslation()
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const toast = useToast()
  const fmt = useFormatters()
  const errorMessage = useErrorMessage()
  const actionLabel = useActionLabel()
  const queryClient = useQueryClient()
  const { can, isSuperAdmin } = useAdminAccess()
  const rules = useUserPermissions()
  const mutations = useUserMutations({ onDeleted: () => navigate('/users') })
  const [signingOut, setSigningOut] = useState(false)
  const [editing, setEditing] = useState(false)
  // null = unchanged, showing the roles the user currently has.
  const [roleDraft, setRoleDraft] = useState<number[] | null>(null)
  const [overridePermission, setOverridePermission] = useState('')
  const [overrideAllowed, setOverrideAllowed] = useState('true')

  const detailQuery = useQuery({
    queryKey: ['admin-user', id],
    queryFn: ({ signal }) => adminApi.getUser(id, signal),
    enabled: Number.isInteger(id) && id > 0,
  })
  const rolesQuery = useQuery({
    queryKey: ['admin-roles'],
    queryFn: ({ signal }) => adminApi.listRoles(signal),
    enabled: can('role:get-all'),
  })
  const permissionsQuery = useQuery({
    queryKey: ['admin-permissions'],
    queryFn: ({ signal }) => adminApi.listPermissions(signal),
    enabled: can('permission:get-all') && can('user:assign-permission'),
  })
  const user = detailQuery.data?.user
  usePageTitle(user ? `@${user.username}` : t('sa.tabs.users'))

  const currentRoleIds = useMemo(() => user?.roles.map((role) => role.id) ?? [], [user])
  const roleIds = roleDraft ?? currentRoleIds

  const refresh = async () => {
    await mutations.invalidate()
    await queryClient.invalidateQueries({ queryKey: ['admin-user', id] })
  }
  const updateMutation = useMutation({
    mutationFn: (payload: Parameters<typeof adminApi.updateUser>[1]) => adminApi.updateUser(id, payload),
    onSuccess: async (updated) => {
      await refresh()
      toast.success(t('sa.toast.updated', { name: updated.username }))
      setEditing(false)
    },
  })
  const signOutMutation = useMutation({
    mutationFn: () => adminApi.signOutEverywhere(id),
    onSuccess: async () => {
      setSigningOut(false)
      toast.success(t('sa.toast.signedOut', { name: user?.username }))
      await refresh()
    },
  })
  const rolesMutation = useMutation({
    mutationFn: () => adminApi.setRoles(id, roleIds),
    onSuccess: async (updated) => {
      await refresh()
      setRoleDraft(null)
      toast.success(t('sa.toast.rolesSaved', { name: updated.username }))
    },
    onError: (error) => toast.error(errorMessage(error)),
  })
  const overrideMutation = useMutation({
    mutationFn: () => adminApi.setUserPermission(id, Number(overridePermission), overrideAllowed === 'true'),
    onSuccess: async () => {
      await refresh()
      setOverridePermission('')
      toast.success(t('sa.toast.overrideSaved'))
    },
    onError: (error) => toast.error(errorMessage(error)),
  })
  const removeOverrideMutation = useMutation({
    mutationFn: (permissionId: number) => adminApi.removeUserPermission(id, permissionId),
    onSuccess: async () => {
      await refresh()
      toast.success(t('sa.toast.overrideRemoved'))
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const roles = rolesQuery.data ?? []
  const assignable = canAssignRoleFor(isSuperAdmin, can('admin:manage'))
  const rolesChanged =
    roleIds.length !== currentRoleIds.length ||
    roleIds.some((roleId) => !currentRoleIds.includes(roleId))

  if (detailQuery.isPending) return <Loading label={t('common.loading')} />
  if (detailQuery.isError || !user) {
    const notFound = detailQuery.error instanceof ApiError && detailQuery.error.status === 404
    return (
      <GlassCard className="content-card">
        <ErrorState
          description={notFound ? t('sa.users.notFound') : errorMessage(detailQuery.error)}
          onRetry={notFound ? undefined : () => void detailQuery.refetch()}
          title={t('common.loadError')}
        />
      </GlassCard>
    )
  }

  const detail = detailQuery.data!
  const canEditRoles = rules.canChangeRoles(user) && roles.length > 0
  const canOverride = can('user:assign-permission') && rules.canManage(user)

  return (
    <div className="sa-page">
      <Link className="sa-back" to="/users">
        <ArrowLeft aria-hidden="true" size={16} />
        {t('sa.users.back')}
      </Link>

      <GlassCard className="sa-card sa-profile">
        <div className="sa-profile__main">
          <UserIdentity {...user} />
          <div className="sa-profile__badges">
            <UserStatusBadge status={user.status} />
            {user.isSuperAdmin && <span className="sa-chip sa-chip--super"><ShieldCheck size={13} /> {t('sa.roles.superAdmin')}</span>}
            {rules.isSelf(user) && <span className="sa-chip">{t('sa.users.you')}</span>}
          </div>
        </div>
        <div className="sa-profile__actions">
          {rules.canEdit(user) && (
            <Button onClick={() => { updateMutation.reset(); setEditing(true) }} type="button" variant="secondary">
              <Pencil aria-hidden="true" size={16} />
              {t('sa.actionsUi.edit')}
            </Button>
          )}
          {rules.canChangeStatus(user) &&
            availableStatusActions(user.status).map((action) => {
              const Icon = statusIcons[action]
              return (
                <Button
                  key={action}
                  onClick={() => mutations.askStatus(user, action)}
                  type="button"
                  variant={action === 'suspend' ? 'danger' : 'secondary'}
                >
                  <Icon aria-hidden="true" size={16} />
                  {t(`sa.statusActions.${action}`)}
                </Button>
              )
            })}
          {can('user:update-status') && (rules.canManage(user) || rules.isSelf(user)) && (
            <Button onClick={() => { signOutMutation.reset(); setSigningOut(true) }} type="button" variant="secondary">
              <LogOut aria-hidden="true" size={16} />
              {t('sa.actionsUi.signOutAll')}
            </Button>
          )}
          {rules.canDelete(user) && (
            <Button onClick={() => mutations.askDelete(user)} type="button" variant="danger">
              <Trash2 aria-hidden="true" size={16} />
              {t('sa.actionsUi.delete')}
            </Button>
          )}
        </div>
        {user.statusReason && (
          <p className="sa-notice">
            {t('sa.users.statusReason')}: {user.statusReason} · {fmt.dateTime(user.statusChangedAt)}
          </p>
        )}
        <dl className="sa-facts">
          <div><dt>{t('sa.fields.phone')}</dt><dd>{user.phoneNumber}</dd></div>
          <div><dt>{t('sa.fields.gender')}</dt><dd>{t(`sa.gender.${user.gender}`)}</dd></div>
          <div><dt>{t('sa.fields.birthDate')}</dt><dd>{fmt.date(user.birthDate)}</dd></div>
          <div><dt>{t('sa.table.registered')}</dt><dd>{fmt.dateTime(user.createdAt)}</dd></div>
          <div><dt>{t('sa.table.lastLogin')}</dt><dd>{user.lastLoginAt ? fmt.dateTime(user.lastLoginAt) : t('sa.users.never')}</dd></div>
          <div><dt>{t('sa.users.updated')}</dt><dd>{fmt.dateTime(user.updatedAt)}</dd></div>
          <div><dt>{t('sa.users.wordsInProgress')}</dt><dd>{fmt.number(detail.stats.wordsInProgress)}</dd></div>
          <div><dt>{t('sa.users.wordLists')}</dt><dd>{fmt.number(detail.stats.wordListCategories)}</dd></div>
        </dl>
      </GlassCard>

      <div className="sa-grid">
        <GlassCard className="sa-card">
          <div className="sa-card__head">
            <h2>{t('sa.users.rolesTitle')}</h2>
            <span className="sa-muted">{t('sa.users.effectivePermissions', { count: detail.effectivePermissions.filter((p) => p !== '*').length })}</span>
          </div>
          {canEditRoles ? (
            <>
              <div className="sa-role-picker sa-role-picker--inline">
                {roles.map((role) => {
                  const allowed = assignable(role)
                  return (
                    <label className={`sa-check${allowed ? '' : ' sa-check--disabled'}`} key={role.id} title={allowed ? undefined : t('sa.roles.notAllowed')}>
                      <input
                        checked={roleIds.includes(role.id)}
                        disabled={!allowed}
                        onChange={(e) =>
                          setRoleDraft(
                            e.target.checked ? [...roleIds, role.id] : roleIds.filter((value) => value !== role.id),
                          )
                        }
                        type="checkbox"
                      />
                      <span>{role.title}</span>
                    </label>
                  )
                })}
              </div>
              <div className="sa-card__foot">
                <Button disabled={!rolesChanged} onClick={() => setRoleDraft(null)} type="button" variant="ghost">
                  {t('sa.actionsUi.reset')}
                </Button>
                <Button disabled={!rolesChanged} loading={rolesMutation.isPending} onClick={() => rolesMutation.mutate()} type="button">
                  {t('sa.users.saveRoles')}
                </Button>
              </div>
            </>
          ) : (
            <RoleChips empty={t('sa.users.noRoles')} roles={user.roles} />
          )}

          <h3 className="sa-subhead"><KeyRound aria-hidden="true" size={15} /> {t('sa.users.overrides')}</h3>
          {detail.permissionOverrides.length === 0 ? (
            <p className="sa-muted">{t('sa.users.noOverrides')}</p>
          ) : (
            <ul className="sa-overrides">
              {detail.permissionOverrides.map((override) => (
                <li key={override.permissionId}>
                  <code>{override.key}</code>
                  <span className={`sa-badge sa-badge--${override.isAllowed ? 'active' : 'suspended'}`}>
                    {override.isAllowed ? t('sa.users.allow') : t('sa.users.deny')}
                  </span>
                  {canOverride && can('user:remove-permission') && (
                    <Button
                      aria-label={t('sa.actionsUi.remove')}
                      className="icon-button"
                      loading={removeOverrideMutation.isPending && removeOverrideMutation.variables === override.permissionId}
                      onClick={() => removeOverrideMutation.mutate(override.permissionId)}
                      type="button"
                      variant="ghost"
                    >
                      <X aria-hidden="true" size={15} />
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {canOverride && permissionsQuery.data && (
            <form
              className="sa-inline-form"
              onSubmit={(event) => {
                event.preventDefault()
                if (overridePermission) overrideMutation.mutate()
              }}
            >
              <Select
                label={t('sa.users.permission')}
                onChange={(e) => setOverridePermission(e.target.value)}
                options={[
                  { value: '', label: t('sa.users.choosePermission') },
                  ...permissionsQuery.data
                    .map((p) => ({ value: String(p.id), label: `${p.resource}:${p.action}` }))
                    .sort((a, b) => a.label.localeCompare(b.label)),
                ]}
                value={overridePermission}
              />
              <Select
                label={t('sa.users.effect')}
                onChange={(e) => setOverrideAllowed(e.target.value)}
                options={[
                  { value: 'true', label: t('sa.users.allow') },
                  { value: 'false', label: t('sa.users.deny') },
                ]}
                value={overrideAllowed}
              />
              <Button disabled={!overridePermission} loading={overrideMutation.isPending} type="submit" variant="secondary">
                {t('sa.actionsUi.add')}
              </Button>
            </form>
          )}
        </GlassCard>

        <GlassCard className="sa-card">
          <div className="sa-card__head">
            <h2>{t('sa.users.activity')}</h2>
            {can('audit-log:get-all') && (
              <Link className="sa-link" to={`/audit-logs?actorId=${user.id}`}>{t('sa.overview.viewAll')}</Link>
            )}
          </div>
          {detail.recentActivity.length === 0 ? (
            <p className="sa-muted">{t('sa.audit.empty')}</p>
          ) : (
            <ul className="sa-timeline">
              {detail.recentActivity.map((entry) => (
                <li className={entry.success ? '' : 'sa-timeline--failed'} key={entry.id}>
                  <span aria-hidden="true" className="sa-timeline__dot" />
                  <span>
                    <strong>{actionLabel(entry.action)}</strong>
                    <span className="sa-muted">
                      {entry.actorId === user.id ? t('sa.users.byThisUser') : entry.actorUsername ? `@${entry.actorUsername}` : t('sa.audit.system')}
                      {entry.targetLabel && entry.targetLabel !== user.username ? ` → ${entry.targetLabel}` : ''}
                      {' · '}
                      <time dateTime={entry.createdAt} title={fmt.dateTime(entry.createdAt)}>{fmt.ago(entry.createdAt)}</time>
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>
      </div>

      <UserFormModal
        error={updateMutation.isError ? errorMessage(updateMutation.error) : null}
        onClose={() => setEditing(false)}
        onUpdate={(payload) => updateMutation.mutate(payload)}
        open={editing}
        submitting={updateMutation.isPending}
        title={t('sa.users.edit')}
        user={user}
      />
      <ConfirmDialog
        cancelLabel={t('common.cancel')}
        confirmLabel={t('sa.actionsUi.signOutAll')}
        description={t('sa.signOutDialog.body', { name: user.username })}
        error={signOutMutation.isError ? errorMessage(signOutMutation.error) : undefined}
        loading={signOutMutation.isPending}
        onCancel={() => setSigningOut(false)}
        onConfirm={() => signOutMutation.mutate()}
        open={signingOut}
        title={t('sa.signOutDialog.title')}
      />
      {mutations.dialogs}
    </div>
  )
}

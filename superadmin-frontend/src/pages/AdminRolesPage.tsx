import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { KeyRound, Lock, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { GlassCard } from '../components/ui/GlassCard'
import { Input } from '../components/ui/Input'
import { Loading } from '../components/ui/Loading'
import { Modal } from '../components/ui/Modal'
import { useToast } from '../components/ui/toast-context'
import { usePageTitle } from '../hooks/usePageTitle'
import { adminApi } from '../services/admin'
import type { AdminRole, PermissionDefinition } from '../services/admin'
import { cn } from '../lib/cn'
import { RequirePermission } from '../layout/RequirePermission'
import { useAdminAccess, useErrorMessage, useFormatters } from './admin-utils'

const SYSTEM_ONLY = new Set(['setting:update', 'admin:manage'])

export function AdminRolesPage() {
  return (
    <RequirePermission permission="role:get-all">
      <Roles />
    </RequirePermission>
  )
}

function Roles() {
  const { t } = useTranslation()
  const toast = useToast()
  const fmt = useFormatters()
  const errorMessage = useErrorMessage()
  const queryClient = useQueryClient()
  const { can, isSuperAdmin } = useAdminAccess()
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [editor, setEditor] = useState<{ role: AdminRole | null; title: string; description: string } | null>(null)
  const [deleting, setDeleting] = useState<AdminRole | null>(null)
  const [filter, setFilter] = useState('')
  usePageTitle(t('sa.tabs.roles'))

  const rolesQuery = useQuery({ queryKey: ['admin-roles'], queryFn: ({ signal }) => adminApi.listRoles(signal) })
  const roles = rolesQuery.data ?? []
  const selected = roles.find((role) => role.id === selectedId) ?? roles[0] ?? null

  const permissionsQuery = useQuery({
    queryKey: ['admin-permissions'],
    queryFn: ({ signal }) => adminApi.listPermissions(signal),
    enabled: can('permission:get-all'),
  })
  const rolePermissionsQuery = useQuery({
    queryKey: ['admin-role-permissions', selected?.id],
    queryFn: ({ signal }) => adminApi.getRolePermissions(selected!.id, signal),
    enabled: selected !== null && can('role:get-by-id'),
  })
  const assigned = useMemo(
    () => new Set((rolePermissionsQuery.data ?? []).map((row) => row.permissionId)),
    [rolePermissionsQuery.data],
  )
  const grouped = useMemo(() => {
    const term = filter.trim().toLowerCase()
    const groups = new Map<string, PermissionDefinition[]>()
    for (const permission of permissionsQuery.data ?? []) {
      if (term && !`${permission.resource}:${permission.action}`.includes(term)) continue
      groups.set(permission.resource, [...(groups.get(permission.resource) ?? []), permission])
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [permissionsQuery.data, filter])

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['admin-roles'] })
    await queryClient.invalidateQueries({ queryKey: ['admin-role-permissions'] })
    await queryClient.invalidateQueries({ queryKey: ['admin-me'] })
  }
  const saveRole = useMutation({
    mutationFn: async (input: { role: AdminRole | null; title: string; description: string }) => {
      const payload = { title: input.title.trim(), description: input.description.trim() || null }
      return input.role ? adminApi.updateRole(input.role.id, payload) : adminApi.createRole(payload)
    },
    onSuccess: async (role, input) => {
      await invalidate()
      toast.success(t(input.role ? 'sa.toast.roleUpdated' : 'sa.toast.roleCreated', { name: role.title }))
      setEditor(null)
      setSelectedId(role.id)
    },
  })
  const deleteRole = useMutation({
    mutationFn: (role: AdminRole) => adminApi.deleteRole(role.id),
    onSuccess: async (_, role) => {
      await invalidate()
      toast.success(t('sa.toast.roleDeleted', { name: role.title }))
      setDeleting(null)
      setSelectedId(null)
    },
  })
  const togglePermission = useMutation({
    mutationFn: ({ permissionId, on }: { permissionId: number; on: boolean }) =>
      on
        ? adminApi.assignRolePermission(selected!.id, permissionId)
        : adminApi.removeRolePermission(selected!.id, permissionId),
    onSuccess: invalidate,
    onError: (error) => toast.error(errorMessage(error)),
  })

  const canEditRole = (role: AdminRole) => {
    if (role.isSuperAdmin) return false
    if (role.isAdministrator && !can('admin:manage')) return false
    return true
  }
  const canEditPermissions = (role: AdminRole) => {
    if (role.isSuperAdmin) return isSuperAdmin
    return canEditRole(role) && can('role:assign-permission') && can('role:remove-permission')
  }
  const canGrant = (key: string) => isSuperAdmin || (!SYSTEM_ONLY.has(key) && can(key))

  function submitRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (editor) saveRole.mutate(editor)
  }

  if (rolesQuery.isPending) return <Loading label={t('common.loading')} />
  if (rolesQuery.isError) {
    return (
      <GlassCard className="content-card">
        <ErrorState description={errorMessage(rolesQuery.error)} onRetry={() => void rolesQuery.refetch()} title={t('common.loadError')} />
      </GlassCard>
    )
  }

  return (
    <div className="sa-page">
      <div className="sa-split">
        <GlassCard className="sa-card">
          <div className="sa-toolbar">
            <div className="sa-toolbar__title">
              <h2>{t('sa.roles.title')}</h2>
              <p className="sa-muted">{t('sa.roles.subtitle')}</p>
            </div>
            {can('role:create') && (
              <Button onClick={() => { saveRole.reset(); setEditor({ role: null, title: '', description: '' }) }} type="button">
                <Plus aria-hidden="true" size={17} />
                {t('sa.roles.create')}
              </Button>
            )}
          </div>
          {roles.length === 0 ? (
            <EmptyState description="" icon={<KeyRound size={20} />} title={t('sa.roles.empty')} />
          ) : (
            <ul className="sa-role-list">
              {roles.map((role) => (
                <li key={role.id}>
                  <button
                    aria-current={selected?.id === role.id}
                    className={cn('sa-role-item', selected?.id === role.id && 'sa-role-item--active')}
                    onClick={() => setSelectedId(role.id)}
                    type="button"
                  >
                    <span className="sa-role-item__title">
                      {role.isSuperAdmin && <Lock aria-hidden="true" size={13} />}
                      {role.title}
                    </span>
                    <span className="sa-muted">
                      {t('sa.roles.counts', { users: fmt.number(role.users), permissions: role.isSuperAdmin ? t('sa.roles.all') : fmt.number(role.permissions) })}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </GlassCard>

        {selected && (
          <GlassCard className="sa-card">
            <div className="sa-toolbar">
              <div className="sa-toolbar__title">
                <h2>{selected.title}</h2>
                <p className="sa-muted">{selected.description || t('sa.roles.noDescription')}</p>
              </div>
              <div className="sa-row-actions">
                {can('role:update') && canEditRole(selected) && (
                  <Button onClick={() => { saveRole.reset(); setEditor({ role: selected, title: selected.title, description: selected.description ?? '' }) }} type="button" variant="secondary">
                    <Pencil aria-hidden="true" size={16} />
                    {t('sa.actionsUi.edit')}
                  </Button>
                )}
                {can('role:delete') && canEditRole(selected) && (
                  <Button disabled={selected.users > 0} onClick={() => { deleteRole.reset(); setDeleting(selected) }} title={selected.users > 0 ? t('sa.roles.inUse') : undefined} type="button" variant="danger">
                    <Trash2 aria-hidden="true" size={16} />
                    {t('sa.actionsUi.delete')}
                  </Button>
                )}
              </div>
            </div>

            {selected.isSuperAdmin ? (
              <p className="sa-notice">{t('sa.roles.superAdminNote')}</p>
            ) : !canEditPermissions(selected) ? (
              <p className="sa-notice">{t('sa.roles.readOnlyNote')}</p>
            ) : null}

            {!can('permission:get-all') ? (
              <p className="sa-muted">{t('sa.errors.noAccessBody')}</p>
            ) : permissionsQuery.isPending || rolePermissionsQuery.isPending ? (
              <Loading label={t('common.loading')} />
            ) : (
              <>
                <Input
                  label={t('sa.roles.filterPermissions')}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder="user:, word…"
                  type="search"
                  value={filter}
                  wrapperClassName="sa-filters__search"
                />
                <div className="sa-matrix">
                  {grouped.map(([resource, permissions]) => (
                    <fieldset className="sa-matrix__group" key={resource}>
                      <legend>{resource}</legend>
                      {permissions.map((permission) => {
                        const key = `${permission.resource}:${permission.action}`
                        const checked = selected.isSuperAdmin || assigned.has(permission.id)
                        const editable =
                          !selected.isSuperAdmin &&
                          canEditPermissions(selected) &&
                          (checked || canGrant(key))
                        return (
                          <label className={cn('sa-check', !editable && 'sa-check--disabled')} key={permission.id} title={permission.description ?? key}>
                            <input
                              checked={checked}
                              disabled={!editable || togglePermission.isPending}
                              onChange={(e) => togglePermission.mutate({ permissionId: permission.id, on: e.target.checked })}
                              type="checkbox"
                            />
                            <span>{permission.action}</span>
                            {SYSTEM_ONLY.has(key) && <Lock aria-label={t('sa.roles.systemOnly')} size={12} />}
                          </label>
                        )
                      })}
                    </fieldset>
                  ))}
                </div>
              </>
            )}
          </GlassCard>
        )}
      </div>

      <Modal onClose={() => setEditor(null)} open={editor !== null} title={editor?.role ? t('sa.roles.edit') : t('sa.roles.create')}>
        {editor && (
          <form className="modal-form sa-form" onSubmit={submitRole}>
            <Input
              label={t('sa.roles.name')}
              maxLength={128}
              onChange={(e) => setEditor({ ...editor, title: e.target.value })}
              required
              value={editor.title}
            />
            <label className="field">
              <span className="field__label">{t('sa.roles.description')}</span>
              <textarea className="sa-textarea" maxLength={500} onChange={(e) => setEditor({ ...editor, description: e.target.value })} rows={3} value={editor.description} />
            </label>
            {saveRole.isError && <p className="inline-error" role="alert">{errorMessage(saveRole.error)}</p>}
            <div className="modal-form__actions">
              <Button onClick={() => setEditor(null)} type="button" variant="ghost">{t('common.cancel')}</Button>
              <Button loading={saveRole.isPending} type="submit">{editor.role ? t('sa.actionsUi.save') : t('sa.actionsUi.create')}</Button>
            </div>
          </form>
        )}
      </Modal>
      <ConfirmDialog
        cancelLabel={t('common.cancel')}
        confirmLabel={t('sa.actionsUi.delete')}
        description={deleting ? t('sa.roles.deleteBody', { name: deleting.title }) : ''}
        error={deleteRole.isError ? errorMessage(deleteRole.error) : undefined}
        loading={deleteRole.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && deleteRole.mutate(deleting)}
        open={deleting !== null}
        title={t('sa.roles.deleteTitle')}
      />
    </div>
  )
}

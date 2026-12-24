import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { Search, ShieldCheck, ShieldPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { GlassCard } from '../components/ui/GlassCard'
import { Input } from '../components/ui/Input'
import { Loading } from '../components/ui/Loading'
import { useToast } from '../components/ui/toast-context'
import { usePageTitle } from '../hooks/usePageTitle'
import { adminApi } from '../services/admin'
import type { AdminUser } from '../services/admin'
import { RequirePermission } from '../layout/RequirePermission'
import { Pagination, RoleChips, UserIdentity, UserStatusBadge } from './AdminWidgets'
import { UserFormModal } from './UserFormModal'
import { UserRowActions } from './UserRowActions'
import { useUserMutations } from './user-actions'
import { canAssignRoleFor, useAdminAccess, useDebounced, useErrorMessage, useFormatters, useListParams } from './admin-utils'

export function AdminAdministratorsPage() {
  return (
    <RequirePermission permission="user:get-all">
      <Administrators />
    </RequirePermission>
  )
}

function Administrators() {
  const { t } = useTranslation()
  const toast = useToast()
  const fmt = useFormatters()
  const errorMessage = useErrorMessage()
  const { can, isSuperAdmin } = useAdminAccess()
  const [params, setParams] = useListParams()
  const [searchInput, setSearchInput] = useState(params.search ?? '')
  const debouncedSearch = useDebounced(searchInput)
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<AdminUser | null>(null)
  const mutations = useUserMutations()
  const canManageAdmins = can('admin:manage')
  usePageTitle(t('sa.tabs.administrators'))

  useEffect(() => {
    if ((params.search ?? '') !== debouncedSearch) setParams({ search: debouncedSearch || undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch])

  const query = useQuery({
    queryKey: ['admin-administrators', params],
    queryFn: ({ signal }) => adminApi.listAdministrators(params, signal),
    placeholderData: keepPreviousData,
  })
  const rolesQuery = useQuery({
    queryKey: ['admin-roles'],
    queryFn: ({ signal }) => adminApi.listRoles(signal),
    enabled: can('role:get-all'),
  })
  const adminRoles = (rolesQuery.data ?? []).filter((role) => role.isAdministrator)
  const defaultAdminRole = adminRoles.find((role) => !role.isSuperAdmin)

  const createMutation = useMutation({
    mutationFn: adminApi.createUser,
    onSuccess: async (user) => {
      await mutations.invalidate()
      toast.success(t('sa.toast.adminCreated', { name: user.username }))
      setCreating(false)
    },
  })
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Parameters<typeof adminApi.updateUser>[1] }) =>
      adminApi.updateUser(id, payload),
    onSuccess: async (user) => {
      await mutations.invalidate()
      toast.success(t('sa.toast.updated', { name: user.username }))
      setEditing(null)
    },
  })

  return (
    <div className="sa-page">
      <GlassCard className="sa-card">
        <div className="sa-toolbar">
          <div className="sa-toolbar__title">
            <h2>{t('sa.admins.title')}</h2>
            <p className="sa-muted">
              {canManageAdmins ? t('sa.admins.subtitle') : t('sa.admins.readOnly')}
            </p>
          </div>
          {canManageAdmins && can('user:create') && (
            <Button disabled={!defaultAdminRole && adminRoles.length === 0} onClick={() => setCreating(true)} type="button">
              <ShieldPlus aria-hidden="true" size={17} />
              {t('sa.admins.create')}
            </Button>
          )}
        </div>
        <div className="sa-filters" role="search">
          <Input
            label={t('sa.filters.search')}
            leadingIcon={<Search size={16} />}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t('sa.filters.searchUsers')}
            type="search"
            value={searchInput}
            wrapperClassName="sa-filters__search"
          />
        </div>

        {query.isPending ? (
          <Loading label={t('common.loading')} />
        ) : query.isError ? (
          <ErrorState description={errorMessage(query.error)} onRetry={() => void query.refetch()} title={t('common.loadError')} />
        ) : query.data.items.length === 0 ? (
          <EmptyState description={t('sa.admins.emptyHint')} icon={<ShieldCheck size={20} />} title={t('sa.admins.empty')} />
        ) : (
          <>
            <div className={`sa-table-wrap${query.isFetching ? ' sa-table-wrap--busy' : ''}`}>
              <table className="sa-table">
                <thead>
                  <tr>
                    <th scope="col">{t('sa.table.user')}</th>
                    <th scope="col">{t('sa.table.roles')}</th>
                    <th scope="col">{t('sa.table.status')}</th>
                    <th scope="col">{t('sa.admins.actions30d')}</th>
                    <th scope="col">{t('sa.admins.lastActivity')}</th>
                    <th scope="col"><span className="sr-only">{t('sa.table.actions')}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {query.data.items.map((admin) => (
                    <tr key={admin.id}>
                      <td data-label={t('sa.table.user')}><UserIdentity {...admin} /></td>
                      <td data-label={t('sa.table.roles')}><RoleChips roles={admin.roles} /></td>
                      <td data-label={t('sa.table.status')}><UserStatusBadge status={admin.status} /></td>
                      <td data-label={t('sa.admins.actions30d')}>{fmt.number(admin.actionsLast30d)}</td>
                      <td data-label={t('sa.admins.lastActivity')} title={fmt.dateTime(admin.lastActivityAt)}>
                        {admin.lastActivityAt ? fmt.ago(admin.lastActivityAt) : t('sa.users.never')}
                      </td>
                      <td className="sa-table__actions">
                        <UserRowActions
                          onDelete={mutations.askDelete}
                          onEdit={(target) => { updateMutation.reset(); setEditing(target) }}
                          onStatus={mutations.askStatus}
                          user={admin}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              onPageChange={(page) => setParams({ ...params, page })}
              page={query.data.page}
              pageSize={query.data.pageSize}
              total={query.data.total}
            />
          </>
        )}
      </GlassCard>

      <UserFormModal
        canAssignRole={canAssignRoleFor(isSuperAdmin, canManageAdmins)}
        defaultRoleIds={defaultAdminRole ? [defaultAdminRole.id] : []}
        error={createMutation.isError ? errorMessage(createMutation.error) : null}
        onClose={() => { setCreating(false); createMutation.reset() }}
        onCreate={(payload) => createMutation.mutate(payload)}
        open={creating}
        roles={rolesQuery.data ?? []}
        submitting={createMutation.isPending}
        title={t('sa.admins.create')}
      />
      <UserFormModal
        error={updateMutation.isError ? errorMessage(updateMutation.error) : null}
        onClose={() => setEditing(null)}
        onUpdate={(payload) => editing && updateMutation.mutate({ id: editing.id, payload })}
        open={editing !== null}
        submitting={updateMutation.isPending}
        title={t('sa.users.edit')}
        user={editing}
      />
      {mutations.dialogs}
    </div>
  )
}

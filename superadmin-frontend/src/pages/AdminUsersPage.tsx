import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Search, UserPlus, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/ui/Button'
import { EmptyState } from '../components/ui/EmptyState'
import { ErrorState } from '../components/ui/ErrorState'
import { GlassCard } from '../components/ui/GlassCard'
import { Input } from '../components/ui/Input'
import { Loading } from '../components/ui/Loading'
import { Select } from '../components/ui/Select'
import { useToast } from '../components/ui/toast-context'
import { usePageTitle } from '../hooks/usePageTitle'
import { adminApi } from '../services/admin'
import type { AdminUser, UserListParams, UserStatus } from '../services/admin'
import { RequirePermission } from '../layout/RequirePermission'
import { Pagination, RoleChips, UserIdentity, UserStatusBadge } from './AdminWidgets'
import { UserFormModal } from './UserFormModal'
import { UserRowActions } from './UserRowActions'
import { useUserMutations } from './user-actions'
import { SORTS, STATUSES, canAssignRoleFor, useAdminAccess, useDebounced, useErrorMessage, useFormatters, useListParams } from './admin-utils'

export function AdminUsersPage() {
  return (
    <RequirePermission permission="user:get-all">
      <UsersList />
    </RequirePermission>
  )
}

function UsersList() {
  const { t } = useTranslation()
  const toast = useToast()
  const fmt = useFormatters()
  const errorMessage = useErrorMessage()
  const queryClient = useQueryClient()
  const { can, isSuperAdmin } = useAdminAccess()
  const [params, setParams] = useListParams()
  const [searchInput, setSearchInput] = useState(params.search ?? '')
  const debouncedSearch = useDebounced(searchInput)
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<AdminUser | null>(null)
  const mutations = useUserMutations()
  usePageTitle(t('sa.tabs.users'))

  useEffect(() => {
    if ((params.search ?? '') !== debouncedSearch) setParams({ search: debouncedSearch || undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch])

  const usersQuery = useQuery({
    queryKey: ['admin-users', params],
    queryFn: ({ signal }) => adminApi.listUsers(params, signal),
    placeholderData: keepPreviousData,
  })
  const rolesQuery = useQuery({
    queryKey: ['admin-roles'],
    queryFn: ({ signal }) => adminApi.listRoles(signal),
    enabled: can('role:get-all'),
  })

  const createMutation = useMutation({
    mutationFn: adminApi.createUser,
    onSuccess: async (user) => {
      await mutations.invalidate()
      toast.success(t('sa.toast.created', { name: user.username }))
      setCreating(false)
    },
  })
  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Parameters<typeof adminApi.updateUser>[1] }) =>
      adminApi.updateUser(id, payload),
    onSuccess: async (user) => {
      await queryClient.invalidateQueries({ queryKey: ['admin-users'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-user', user.id] })
      toast.success(t('sa.toast.updated', { name: user.username }))
      setEditing(null)
    },
  })

  const roles = rolesQuery.data ?? []
  const data = usersQuery.data
  const sortOptions = SORTS.map((value) => ({ value, label: t(`sa.sort.${value}`) }))

  return (
    <div className="sa-page">
      <GlassCard className="sa-card">
        <div className="sa-toolbar">
          <div className="sa-toolbar__title">
            <h2>{t('sa.users.title')}</h2>
            <p className="sa-muted">{t('sa.users.subtitle')}</p>
          </div>
          {can('user:create') && (
            <Button onClick={() => setCreating(true)} type="button">
              <UserPlus aria-hidden="true" size={17} />
              {t('sa.users.create')}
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
          <Select
            label={t('sa.filters.role')}
            onChange={(e) => setParams({ roleId: Number(e.target.value) || undefined })}
            options={[{ value: '', label: t('sa.filters.allRoles') }, ...roles.map((role) => ({ value: String(role.id), label: role.title }))]}
            value={params.roleId ? String(params.roleId) : ''}
          />
          <Select
            label={t('sa.filters.status')}
            onChange={(e) => setParams({ status: (e.target.value || undefined) as UserStatus | undefined })}
            options={[{ value: '', label: t('sa.filters.allStatuses') }, ...STATUSES.map((value) => ({ value, label: t(`sa.status.${value}`) }))]}
            value={params.status ?? ''}
          />
          <Select
            label={t('sa.filters.sort')}
            onChange={(e) => setParams({ sort: e.target.value as UserListParams['sort'] })}
            options={sortOptions}
            value={params.sort}
          />
          <Select
            label={t('sa.filters.order')}
            onChange={(e) => setParams({ order: e.target.value as 'asc' | 'desc' })}
            options={[
              { value: 'desc', label: t('sa.filters.desc') },
              { value: 'asc', label: t('sa.filters.asc') },
            ]}
            value={params.order}
          />
        </div>

        {usersQuery.isPending ? (
          <Loading label={t('common.loading')} />
        ) : usersQuery.isError ? (
          <ErrorState
            description={errorMessage(usersQuery.error)}
            onRetry={() => void usersQuery.refetch()}
            title={t('common.loadError')}
          />
        ) : data && data.items.length === 0 ? (
          <EmptyState
            description={t('sa.users.emptyHint')}
            icon={<Users size={20} />}
            title={t('sa.users.empty')}
          />
        ) : data ? (
          <>
            <div className={`sa-table-wrap${usersQuery.isFetching ? ' sa-table-wrap--busy' : ''}`}>
              <table className="sa-table">
                <thead>
                  <tr>
                    <th scope="col">{t('sa.table.user')}</th>
                    <th scope="col">{t('sa.table.roles')}</th>
                    <th scope="col">{t('sa.table.status')}</th>
                    <th scope="col">{t('sa.table.registered')}</th>
                    <th scope="col">{t('sa.table.lastLogin')}</th>
                    <th scope="col"><span className="sr-only">{t('sa.table.actions')}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((user) => (
                    <tr key={user.id}>
                      <td data-label={t('sa.table.user')}><UserIdentity {...user} /></td>
                      <td data-label={t('sa.table.roles')}><RoleChips empty={t('sa.users.noRoles')} roles={user.roles} /></td>
                      <td data-label={t('sa.table.status')}><UserStatusBadge status={user.status} /></td>
                      <td data-label={t('sa.table.registered')}>{fmt.date(user.createdAt)}</td>
                      <td data-label={t('sa.table.lastLogin')} title={fmt.dateTime(user.lastLoginAt)}>
                        {user.lastLoginAt ? fmt.ago(user.lastLoginAt) : t('sa.users.never')}
                      </td>
                      <td className="sa-table__actions">
                        <UserRowActions
                          onDelete={mutations.askDelete}
                          onEdit={(target) => {
                            updateMutation.reset()
                            setEditing(target)
                          }}
                          onStatus={mutations.askStatus}
                          user={user}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              onPageChange={(page) => setParams({ ...params, page })}
              page={data.page}
              pageSize={data.pageSize}
              total={data.total}
            />
          </>
        ) : null}
      </GlassCard>

      <UserFormModal
        canAssignRole={canAssignRoleFor(isSuperAdmin, can('admin:manage'))}
        error={createMutation.isError ? errorMessage(createMutation.error) : null}
        onClose={() => {
          setCreating(false)
          createMutation.reset()
        }}
        onCreate={(payload) => createMutation.mutate(payload)}
        open={creating}
        roles={can('user:assign-role') ? roles : []}
        submitting={createMutation.isPending}
        title={t('sa.users.create')}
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

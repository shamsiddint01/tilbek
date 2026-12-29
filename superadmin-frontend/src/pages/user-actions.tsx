import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Ban, CircleCheck, CirclePause, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { Modal } from '../components/ui/Modal'
import { useToast } from '../components/ui/toast-context'
import { adminApi } from '../services/admin'
import type { AdminUser, UserStatus } from '../services/admin'
import { useAdminAccess, useErrorMessage } from './admin-utils'

export type StatusAction = 'activate' | 'deactivate' | 'suspend' | 'restore'

const actionTarget: Record<StatusAction, UserStatus> = {
  activate: 'active',
  restore: 'active',
  deactivate: 'inactive',
  suspend: 'suspended',
}

/** Mirrors the server's rules so the UI only offers allowed actions. */
export function useUserPermissions() {
  const { can, isSuperAdmin, me } = useAdminAccess()
  const canManage = (user: AdminUser) => {
    if (me && user.id === me.id) return false
    if (user.isSuperAdmin && !isSuperAdmin) return false
    if (user.isAdministrator && !can('admin:manage')) return false
    return true
  }
  return {
    canManage,
    canEdit: (user: AdminUser) =>
      can('user:update') && (canManage(user) || (me !== null && me.id === user.id)),
    canChangeStatus: (user: AdminUser) => can('user:update-status') && canManage(user),
    canDelete: (user: AdminUser) => can('user:delete') && canManage(user),
    canChangeRoles: (user: AdminUser) => can('user:assign-role') && canManage(user),
    isSelf: (user: AdminUser) => me !== null && me.id === user.id,
  }
}

export function availableStatusActions(status: UserStatus): StatusAction[] {
  if (status === 'active') return ['deactivate', 'suspend']
  if (status === 'inactive') return ['activate', 'suspend']
  return ['restore']
}

export const statusIcons = { activate: CircleCheck, restore: RotateCcw, deactivate: CirclePause, suspend: Ban }

/** Status-change and delete flows with confirmation dialogs and toasts. */
export function useUserMutations(options: { onDeleted?: () => void } = {}) {
  const { t } = useTranslation()
  const toast = useToast()
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const [statusTarget, setStatusTarget] = useState<{ user: AdminUser; action: StatusAction } | null>(null)
  const [reason, setReason] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<AdminUser | null>(null)

  const invalidate = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
      queryClient.invalidateQueries({ queryKey: ['admin-user'] }),
      queryClient.invalidateQueries({ queryKey: ['admin-administrators'] }),
      queryClient.invalidateQueries({ queryKey: ['admin-overview'] }),
      queryClient.invalidateQueries({ queryKey: ['admin-roles'] }),
    ])

  const statusMutation = useMutation({
    mutationFn: ({ user, action }: { user: AdminUser; action: StatusAction }) =>
      adminApi.setStatus(user.id, actionTarget[action], reason.trim() || undefined),
    onSuccess: async (user, { action }) => {
      await invalidate()
      toast.success(t(`sa.toast.${action}`, { name: user.username }))
      setStatusTarget(null)
      setReason('')
    },
  })
  const deleteMutation = useMutation({
    mutationFn: (user: AdminUser) => adminApi.deleteUser(user.id),
    onSuccess: async (_, user) => {
      await invalidate()
      toast.success(t('sa.toast.deleted', { name: user.username }))
      setDeleteTarget(null)
      options.onDeleted?.()
    },
  })

  const dialogs = (
    <>
      <Modal
        onClose={() => {
          setStatusTarget(null)
          setReason('')
          statusMutation.reset()
        }}
        open={statusTarget !== null}
        title={statusTarget ? t(`sa.statusDialog.${statusTarget.action}.title`) : ''}
      >
        {statusTarget && (
          <div className="modal-form sa-form">
            <p className="sa-dialog-text">
              {t(`sa.statusDialog.${statusTarget.action}.body`, { name: statusTarget.user.username })}
            </p>
            {(statusTarget.action === 'suspend' || statusTarget.action === 'deactivate') && (
              <label className="field">
                <span className="field__label">{t('sa.statusDialog.reason')}</span>
                <textarea
                  className="sa-textarea"
                  maxLength={256}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={t('sa.statusDialog.reasonPlaceholder')}
                  rows={3}
                  value={reason}
                />
              </label>
            )}
            {statusMutation.isError && (
              <p className="inline-error" role="alert">{errorMessage(statusMutation.error)}</p>
            )}
            <div className="modal-form__actions">
              <Button onClick={() => setStatusTarget(null)} type="button" variant="ghost">
                {t('common.cancel')}
              </Button>
              <Button
                loading={statusMutation.isPending}
                onClick={() => statusMutation.mutate(statusTarget)}
                type="button"
                variant={statusTarget.action === 'suspend' ? 'danger' : 'primary'}
              >
                {t(`sa.statusActions.${statusTarget.action}`)}
              </Button>
            </div>
          </div>
        )}
      </Modal>
      <ConfirmDialog
        cancelLabel={t('common.cancel')}
        confirmLabel={t('sa.actionsUi.delete')}
        description={deleteTarget ? t('sa.deleteDialog.body', { name: deleteTarget.username }) : ''}
        error={deleteMutation.isError ? errorMessage(deleteMutation.error) : undefined}
        loading={deleteMutation.isPending}
        onCancel={() => {
          setDeleteTarget(null)
          deleteMutation.reset()
        }}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget)}
        open={deleteTarget !== null}
        title={t('sa.deleteDialog.title')}
      />
    </>
  )

  return {
    dialogs,
    askStatus: (user: AdminUser, action: StatusAction) => {
      statusMutation.reset()
      setReason('')
      setStatusTarget({ user, action })
    },
    askDelete: (user: AdminUser) => {
      deleteMutation.reset()
      setDeleteTarget(user)
    },
    invalidate,
  }
}

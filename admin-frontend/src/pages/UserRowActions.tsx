import { Eye, Pencil, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import type { AdminUser } from '../services/admin'
import { availableStatusActions, statusIcons, useUserPermissions } from './user-actions'
import type { StatusAction } from './user-actions'

/** Icon buttons for a user row. */
export function UserRowActions({
  user,
  onEdit,
  onStatus,
  onDelete,
}: {
  user: AdminUser
  onEdit?: (user: AdminUser) => void
  onStatus: (user: AdminUser, action: StatusAction) => void
  onDelete: (user: AdminUser) => void
}) {
  const { t } = useTranslation()
  const rules = useUserPermissions()
  return (
    <div className="sa-row-actions">
      <Link aria-label={t('sa.actionsUi.view')} className="icon-button" title={t('sa.actionsUi.view')} to={`/users/${user.id}`}>
        <Eye aria-hidden="true" size={16} />
      </Link>
      {onEdit && rules.canEdit(user) && (
        <Button
          aria-label={t('sa.actionsUi.edit')}
          className="icon-button"
          onClick={() => onEdit(user)}
          title={t('sa.actionsUi.edit')}
          type="button"
          variant="ghost"
        >
          <Pencil aria-hidden="true" size={16} />
        </Button>
      )}
      {rules.canChangeStatus(user) &&
        availableStatusActions(user.status).map((action) => {
          const Icon = statusIcons[action]
          return (
            <Button
              aria-label={t(`sa.statusActions.${action}`)}
              className="icon-button"
              key={action}
              onClick={() => onStatus(user, action)}
              title={t(`sa.statusActions.${action}`)}
              type="button"
              variant="ghost"
            >
              <Icon aria-hidden="true" size={16} />
            </Button>
          )
        })}
      {rules.canDelete(user) && (
        <Button
          aria-label={t('sa.actionsUi.delete')}
          className="icon-button sa-danger-icon"
          onClick={() => onDelete(user)}
          title={t('sa.actionsUi.delete')}
          type="button"
          variant="ghost"
        >
          <Trash2 aria-hidden="true" size={16} />
        </Button>
      )}
    </div>
  )
}

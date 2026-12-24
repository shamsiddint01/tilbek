import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ErrorState } from '../components/ui/ErrorState'
import { GlassCard } from '../components/ui/GlassCard'
import { useAdminAccess } from '../pages/admin-utils'

/** Gate for a single page; the API enforces the same permission. */
export function RequirePermission({ permission, children }: { permission: string; children: ReactNode }) {
  const { t } = useTranslation()
  const { can } = useAdminAccess()
  if (can(permission)) return <>{children}</>
  return (
    <GlassCard className="content-card">
      <ErrorState description={t('sa.errors.noAccessBody')} title={t('sa.errors.noAccess')} />
    </GlassCard>
  )
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, Globe2, Lock, Megaphone, Save, Server, UserPlus } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/ui/Button'
import { ErrorState } from '../components/ui/ErrorState'
import { GlassCard } from '../components/ui/GlassCard'
import { Input } from '../components/ui/Input'
import { Loading } from '../components/ui/Loading'
import { Select } from '../components/ui/Select'
import { useToast } from '../components/ui/toast-context'
import { usePageTitle } from '../hooks/usePageTitle'
import { adminApi } from '../services/admin'
import type { SettingsSection, SystemSettings } from '../services/admin'
import { RequirePermission } from '../layout/RequirePermission'
import { Toggle } from './AdminWidgets'
import { useAdminAccess, useErrorMessage, useFormatters } from './admin-utils'
import { localeOptions } from '../i18n/locales'

/** The server knows only these three as the default language. */
const platformLocales = localeOptions.filter(({ value }) => ['uz', 'en', 'ru'].includes(value))

const sections: { key: SettingsSection; icon: LucideIcon }[] = [
  { key: 'general', icon: Globe2 },
  { key: 'announcement', icon: Megaphone },
  { key: 'platform', icon: Server },
  { key: 'registration', icon: UserPlus },
  { key: 'security', icon: Lock },
  { key: 'notifications', icon: Bell },
]

export function AdminSettingsPage() {
  return (
    <RequirePermission permission="setting:get-all">
      <Settings />
    </RequirePermission>
  )
}

function Settings() {
  const { t } = useTranslation()
  const errorMessage = useErrorMessage()
  const { isSuperAdmin, can } = useAdminAccess()
  usePageTitle(t('sa.tabs.settings'))
  const query = useQuery({ queryKey: ['admin-settings'], queryFn: ({ signal }) => adminApi.getSettings(signal) })
  const rolesQuery = useQuery({
    queryKey: ['admin-roles'],
    queryFn: ({ signal }) => adminApi.listRoles(signal),
    enabled: can('role:get-all'),
  })

  if (query.isPending) return <Loading label={t('common.loading')} />
  if (query.isError) {
    return (
      <GlassCard className="content-card">
        <ErrorState description={errorMessage(query.error)} onRetry={() => void query.refetch()} title={t('common.loadError')} />
      </GlassCard>
    )
  }
  const editable = isSuperAdmin && can('setting:update')

  return (
    <div className="sa-page">
      {!editable && <p className="sa-notice">{t('sa.settings.readOnly')}</p>}
      <div className="sa-settings">
        {sections.map(({ key, icon }) => (
          <SettingsCard
            editable={editable}
            icon={icon}
            // Remount with fresh values whenever the saved settings change.
            key={`${key}:${JSON.stringify(query.data.values[key])}`}
            meta={query.data.meta[key]}
            roles={(rolesQuery.data ?? []).filter((role) => !role.isAdministrator)}
            section={key}
            values={query.data.values[key]}
          />
        ))}
      </div>
    </div>
  )
}

function SettingsCard<K extends SettingsSection>({
  section,
  values,
  meta,
  icon: Icon,
  editable,
  roles,
}: {
  section: K
  values: SystemSettings[K]
  meta: { updatedAt: string | null; updatedBy: string | null }
  icon: LucideIcon
  editable: boolean
  roles: { id: number; title: string }[]
}) {
  const { t: translate } = useTranslation()
  // Keys here are built from the section name at runtime.
  const t = translate as unknown as (key: string, options?: Record<string, unknown>) => string
  const toast = useToast()
  const fmt = useFormatters()
  const errorMessage = useErrorMessage()
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState<SystemSettings[K]>(values)
  const dirty = JSON.stringify(draft) !== JSON.stringify(values)

  const mutation = useMutation({
    mutationFn: () => adminApi.updateSettings(section, draft),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin-settings'] })
      await queryClient.invalidateQueries({ queryKey: ['public-settings'] })
      await queryClient.invalidateQueries({ queryKey: ['admin-overview'] })
      toast.success(t('sa.toast.settingsSaved', { section: t(`sa.settings.${section}.title`) }))
    },
  })

  const d = draft as Record<string, unknown>
  const set = (key: string, value: unknown) => setDraft({ ...draft, [key]: value } as SystemSettings[K])
  const num = (key: string, min: number, max: number) => (
    <Input
      disabled={!editable}
      label={t(`sa.settings.${section}.${key}`)}
      max={max}
      min={min}
      onChange={(e) => set(key, e.target.value === '' ? '' : Number(e.target.value))}
      required
      type="number"
      value={String(d[key] ?? '')}
    />
  )
  const toggle = (key: string) => (
    <Toggle
      checked={Boolean(d[key])}
      description={t(`sa.settings.${section}.${key}Hint`, { defaultValue: '' }) || undefined}
      disabled={!editable}
      label={t(`sa.settings.${section}.${key}`)}
      onChange={(checked) => set(key, checked)}
    />
  )

  let fields: ReactNode
  if (section === 'general') {
    fields = (
      <>
        <Input disabled={!editable} label={t('sa.settings.general.appName')} maxLength={64} onChange={(e) => set('appName', e.target.value)} required value={String(d.appName)} />
        <Input disabled={!editable} label={t('sa.settings.general.supportEmail')} maxLength={128} onChange={(e) => set('supportEmail', e.target.value)} type="email" value={String(d.supportEmail)} />
        <Select
          disabled={!editable}
          label={t('sa.settings.general.defaultLocale')}
          onChange={(e) => set('defaultLocale', e.target.value)}
          options={platformLocales}
          value={String(d.defaultLocale)}
        />
      </>
    )
  } else if (section === 'announcement') {
    fields = (
      <>
        {toggle('enabled')}
        <label className="field">
          <span className="field__label">{t('sa.settings.announcement.message')}</span>
          <textarea className="sa-textarea" dir="auto" disabled={!editable} maxLength={280} onChange={(e) => set('message', e.target.value)} required={Boolean(d.enabled)} rows={3} value={String(d.message)} />
        </label>
      </>
    )
  } else if (section === 'platform') {
    fields = (
      <>
        {toggle('maintenanceMode')}
        <label className="field">
          <span className="field__label">{t('sa.settings.platform.maintenanceMessage')}</span>
          <textarea className="sa-textarea" disabled={!editable} maxLength={280} onChange={(e) => set('maintenanceMessage', e.target.value)} rows={2} value={String(d.maintenanceMessage)} />
        </label>
        {num('defaultPageSize', 10, 100)}
      </>
    )
  } else if (section === 'registration') {
    fields = (
      <>
        {toggle('enabled')}
        {toggle('requireApproval')}
        <Select
          disabled={!editable}
          label={t('sa.settings.registration.defaultRoleId')}
          onChange={(e) => set('defaultRoleId', e.target.value ? Number(e.target.value) : null)}
          options={[{ value: '', label: t('sa.settings.registration.noRole') }, ...roles.map((role) => ({ value: String(role.id), label: role.title }))]}
          value={d.defaultRoleId ? String(d.defaultRoleId) : ''}
        />
      </>
    )
  } else if (section === 'security') {
    fields = (
      <>
        {num('minPasswordLength', 6, 128)}
        {num('maxFailedLoginAttempts', 0, 50)}
        {num('lockoutMinutes', 1, 1440)}
        {num('sessionHours', 1, 168)}
      </>
    )
  } else {
    fields = (
      <>
        {num('failedLoginAlertThreshold', 1, 1000)}
        {toggle('notifyNewRegistrations')}
        {toggle('notifySuspensions')}
        {toggle('notifyPendingApprovals')}
      </>
    )
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    mutation.mutate()
  }

  return (
    <GlassCard className="sa-card">
      <form className="sa-form" onSubmit={submit}>
        <div className="sa-card__head">
          <h2><Icon aria-hidden="true" size={17} /> {t(`sa.settings.${section}.title`)}</h2>
        </div>
        <p className="sa-muted">{t(`sa.settings.${section}.description`)}</p>
        <div className="sa-settings__fields">{fields}</div>
        {mutation.isError && <p className="inline-error" role="alert">{errorMessage(mutation.error)}</p>}
        <div className="sa-card__foot">
          <span className="sa-muted">
            {meta.updatedAt
              ? t('sa.settings.lastUpdated', { time: fmt.dateTime(meta.updatedAt), user: meta.updatedBy ?? '—' })
              : t('sa.settings.defaults')}
          </span>
          {editable && (
            <span className="sa-row-actions">
              <Button disabled={!dirty} onClick={() => setDraft(values)} type="button" variant="ghost">{t('sa.actionsUi.reset')}</Button>
              <Button disabled={!dirty} loading={mutation.isPending} type="submit">
                <Save aria-hidden="true" size={16} />
                {t('sa.actionsUi.save')}
              </Button>
            </span>
          )}
        </div>
      </form>
    </GlassCard>
  )
}

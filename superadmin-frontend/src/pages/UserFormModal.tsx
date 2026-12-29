import { useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Modal } from '../components/ui/Modal'
import { Select } from '../components/ui/Select'
import type {
  AdminRole,
  AdminUser,
  AdminUserPayload,
  CreateAdminUserPayload,
  UserStatus,
} from '../services/admin'

interface FormState extends AdminUserPayload {
  password: string
  roleIds: number[]
  status: UserStatus
}

const empty: FormState = {
  firstName: '',
  lastName: '',
  username: '',
  gender: 'male',
  birthDate: '',
  phoneNumber: '',
  password: '',
  roleIds: [],
  status: 'active',
}

interface UserFormProps {
  user?: AdminUser | null
  roles?: AdminRole[]
  defaultRoleIds?: number[]
  canAssignRole?: (role: AdminRole) => boolean
  submitting: boolean
  error?: string | null
  onClose: () => void
  onCreate?: (payload: CreateAdminUserPayload) => void
  onUpdate?: (payload: Partial<AdminUserPayload>) => void
}

/** Create or edit a user. Roles are only offered when creating. */
export function UserFormModal(props: UserFormProps & { open: boolean; title: string }) {
  const { open, title, ...form } = props
  return (
    <Modal onClose={props.onClose} open={open} title={title}>
      {/* Mounted only while open, so every opening starts from fresh values. */}
      {open && <UserForm key={props.user?.id ?? 'new'} {...form} />}
    </Modal>
  )
}

function UserForm({
  user,
  roles,
  defaultRoleIds,
  canAssignRole,
  submitting,
  error,
  onClose,
  onCreate,
  onUpdate,
}: UserFormProps) {
  const { t } = useTranslation()
  const editing = Boolean(user)
  const [today] = useState(() => new Date().toISOString().slice(0, 10))
  const [form, setForm] = useState<FormState>(() =>
    user
      ? {
          firstName: user.firstName,
          lastName: user.lastName,
          username: user.username,
          gender: user.gender,
          birthDate: user.birthDate,
          phoneNumber: user.phoneNumber,
          password: '',
          roleIds: user.roles.map((role) => role.id),
          status: user.status,
        }
      : { ...empty, roleIds: defaultRoleIds ?? [] },
  )

  function set<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }))
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const profile: AdminUserPayload = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      username: form.username.trim(),
      gender: form.gender,
      birthDate: form.birthDate,
      phoneNumber: form.phoneNumber.trim(),
    }
    if (editing) {
      onUpdate?.({ ...profile, ...(form.password ? { password: form.password } : {}) })
    } else {
      onCreate?.({ ...profile, password: form.password, roleIds: form.roleIds, status: form.status })
    }
  }

  return (
      <form className="modal-form sa-form" onSubmit={submit}>
        <div className="sa-form__grid">
          <Input
            autoComplete="given-name"
            label={t('sa.fields.firstName')}
            maxLength={32}
            onChange={(e) => set('firstName', e.target.value)}
            required
            value={form.firstName}
          />
          <Input
            autoComplete="family-name"
            label={t('sa.fields.lastName')}
            maxLength={32}
            onChange={(e) => set('lastName', e.target.value)}
            required
            value={form.lastName}
          />
          <Input
            autoComplete="off"
            label={t('sa.fields.username')}
            maxLength={64}
            onChange={(e) => set('username', e.target.value)}
            required
            value={form.username}
          />
          <Input
            autoComplete="tel"
            label={t('sa.fields.phone')}
            maxLength={32}
            onChange={(e) => set('phoneNumber', e.target.value)}
            required
            type="tel"
            value={form.phoneNumber}
          />
          <Select
            label={t('sa.fields.gender')}
            onChange={(e) => set('gender', e.target.value as FormState['gender'])}
            options={[
              { value: 'male', label: t('sa.gender.male') },
              { value: 'female', label: t('sa.gender.female') },
            ]}
            value={form.gender}
          />
          <Input
            label={t('sa.fields.birthDate')}
            max={today}
            onChange={(e) => set('birthDate', e.target.value)}
            required
            type="date"
            value={form.birthDate}
          />
          <Input
            autoComplete="new-password"
            label={editing ? t('sa.fields.newPassword') : t('sa.fields.password')}
            maxLength={128}
            onChange={(e) => set('password', e.target.value)}
            placeholder={editing ? t('sa.fields.passwordKeep') : undefined}
            required={!editing}
            type="password"
            value={form.password}
          />
          {!editing && (
            <Select
              label={t('sa.fields.status')}
              onChange={(e) => set('status', e.target.value as UserStatus)}
              options={(['active', 'inactive'] as const).map((value) => ({
                value,
                label: t(`sa.status.${value}`),
              }))}
              value={form.status}
            />
          )}
        </div>

        {!editing && roles && roles.length > 0 && (
          <fieldset className="sa-role-picker">
            <legend>{t('sa.fields.roles')}</legend>
            {roles.map((role) => {
              const allowed = canAssignRole ? canAssignRole(role) : true
              return (
                <label className={`sa-check${allowed ? '' : ' sa-check--disabled'}`} key={role.id}>
                  <input
                    checked={form.roleIds.includes(role.id)}
                    disabled={!allowed}
                    onChange={(e) =>
                      set(
                        'roleIds',
                        e.target.checked
                          ? [...form.roleIds, role.id]
                          : form.roleIds.filter((id) => id !== role.id),
                      )
                    }
                    type="checkbox"
                  />
                  <span>{role.title}</span>
                </label>
              )
            })}
          </fieldset>
        )}

        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}
        <div className="modal-form__actions">
          <Button onClick={onClose} type="button" variant="ghost">
            {t('common.cancel')}
          </Button>
          <Button loading={submitting} type="submit">
            {editing ? t('sa.actionsUi.save') : t('sa.actionsUi.create')}
          </Button>
        </div>
      </form>
  )
}

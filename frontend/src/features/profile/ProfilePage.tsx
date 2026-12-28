import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../components/ui/Button'
import { ErrorState } from '../../components/ui/ErrorState'
import { GlassCard } from '../../components/ui/GlassCard'
import { Input } from '../../components/ui/Input'
import { Loading } from '../../components/ui/Loading'
import { Select } from '../../components/ui/Select'
import { usePageTitle } from '../../hooks/usePageTitle'
import { ApiError, NetworkError } from '../../services/http'
import { profileApi } from '../../services/profile'
import type { Profile, ProfileChanges } from '../../services/profile'
import type { UserGender } from '../../services/users'

const profileKey = ['profile']

/** Uzbek dates are written by hand: browsers often lack Uzbek month names. */
function formatDay(value: string, locale: string) {
  const date = new Date(value)
  return locale === 'uz'
    ? [date.getDate(), date.getMonth() + 1].map((part) => String(part).padStart(2, '0')).join('.') +
        `.${date.getFullYear()}`
    : date.toLocaleDateString(locale === 'ru' ? 'ru-RU' : 'en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
}

export function ProfilePage() {
  const { t } = useTranslation()
  usePageTitle(t('profile.title'))
  const profile = useQuery({
    queryKey: profileKey,
    queryFn: ({ signal }) => profileApi.get(signal),
  })

  if (profile.isPending) return <Loading label={t('common.loading')} />
  if (!profile.data) {
    return (
      <ErrorState
        onRetry={() => void profile.refetch()}
        description={t('profile.errors.loadHint')}
        title={t('profile.errors.load')}
      />
    )
  }
  return <ProfileView profile={profile.data} />
}

function ProfileView({ profile }: { profile: Profile }) {
  const { i18n, t } = useTranslation()
  const [form, setForm] = useState<ProfileChanges>({
    firstName: profile.firstName,
    lastName: profile.lastName,
    gender: profile.gender,
    birthDate: profile.birthDate,
    phoneNumber: profile.phoneNumber,
  })
  const name = `${form.firstName} ${form.lastName}`.trim()

  return (
    <div className="page-stack">
      <GlassCard className="profile-hero">
        <div className="profile-hero__text">
          <h1>{name || `@${profile.username}`}</h1>
          <p>{t('profile.memberSince', { date: formatDay(profile.createdAt, i18n.language) })}</p>
        </div>
      </GlassCard>
      <div className="profile-grid">
        <DetailsForm form={form} onChange={setForm} profile={profile} />
        <PasswordForm minLength={profile.minPasswordLength} username={profile.username} />
      </div>
    </div>
  )
}

interface DetailsFormProps {
  form: ProfileChanges
  onChange: (form: ProfileChanges) => void
  profile: Profile
}

function DetailsForm({ form, onChange, profile }: DetailsFormProps) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [today] = useState(() => new Date().toISOString().slice(0, 10))
  const [checked, setChecked] = useState(false)
  const save = useMutation({
    mutationFn: profileApi.update,
    onSuccess: (saved) => queryClient.setQueryData(profileKey, saved),
  })
  const changed = (Object.keys(form) as (keyof ProfileChanges)[]).some(
    (key) => form[key] !== profile[key],
  )

  function set(changes: Partial<ProfileChanges>) {
    if (!save.isIdle) save.reset()
    onChange({ ...form, ...changes })
  }
  const blank = (value: string) =>
    checked && !value.trim() ? t('profile.errors.blank') : undefined

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const payload = {
      ...form,
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      phoneNumber: form.phoneNumber.trim(),
    }
    setChecked(true)
    if (Object.values(payload).some((value) => !value)) return
    onChange(payload)
    save.mutate(payload)
  }

  return (
    <GlassCard className="home-section">
      <div className="home-section__head">
        <h2>{t('profile.details')}</h2>
      </div>
      <p>{t('profile.usernameNote', { username: profile.username })}</p>
      <form className="profile-form" noValidate onSubmit={submit}>
        <div className="account-form__grid">
          <Input autoComplete="given-name" error={blank(form.firstName)} label={t('account.fields.firstName')} maxLength={32} onChange={(e) => set({ firstName: e.target.value })} value={form.firstName} />
          <Input autoComplete="family-name" error={blank(form.lastName)} label={t('account.fields.lastName')} maxLength={32} onChange={(e) => set({ lastName: e.target.value })} value={form.lastName} />
          <Input autoComplete="tel" error={blank(form.phoneNumber)} label={t('account.fields.phone')} maxLength={32} onChange={(e) => set({ phoneNumber: e.target.value })} type="tel" value={form.phoneNumber} />
          <Input autoComplete="bday" error={blank(form.birthDate)} label={t('account.fields.birthDate')} max={today} onChange={(e) => set({ birthDate: e.target.value })} type="date" value={form.birthDate} />
          <Select
            label={t('account.fields.gender')}
            onChange={(e) => set({ gender: e.target.value as UserGender })}
            options={[
              { value: 'male', label: t('account.gender.male') },
              { value: 'female', label: t('account.gender.female') },
            ]}
            value={form.gender}
          />
        </div>
        {save.isError && (
          <p className="login-notice login-notice--error" role="alert">
            {save.error instanceof NetworkError ? t('login.networkError') : t('profile.errors.invalid')}
          </p>
        )}
        <div className="profile-form__end">
          <Button disabled={!changed} loading={save.isPending} type="submit">{t('profile.save')}</Button>
          <p role="status">{save.isSuccess && t('profile.saved')}</p>
        </div>
      </form>
    </GlassCard>
  )
}

const noPasswords = { current: '', next: '', repeat: '' }

function PasswordForm({ minLength, username }: { minLength: number; username: string }) {
  const { t } = useTranslation()
  const [form, setForm] = useState(noPasswords)
  const [checked, setChecked] = useState(false)
  const change = useMutation({
    mutationFn: profileApi.changePassword,
    onSuccess: () => {
      setForm(noPasswords)
      setChecked(false)
    },
  })

  const problems = {
    current: form.current ? undefined : t('profile.errors.blank'),
    next:
      form.next.length < minLength
        ? t('profile.errors.short', { count: minLength })
        : form.next === form.current
          ? t('profile.errors.same')
          : undefined,
    repeat: form.repeat === form.next ? undefined : t('profile.errors.mismatch'),
  }
  const shown: Partial<typeof problems> = checked ? problems : {}
  const status = change.error instanceof ApiError ? change.error.status : null

  function set(changes: Partial<typeof noPasswords>) {
    if (!change.isIdle) change.reset()
    setForm({ ...form, ...changes })
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setChecked(true)
    if (Object.values(problems).some(Boolean)) return
    change.mutate({ currentPassword: form.current, newPassword: form.next })
  }

  return (
    <GlassCard className="home-section">
      <div className="home-section__head">
        <h2>{t('profile.password')}</h2>
      </div>
      <p>{t('profile.passwordNote', { count: minLength })}</p>
      <form className="profile-form" noValidate onSubmit={submit}>
        {/* Lets password managers know which account this is. */}
        <input autoComplete="username" hidden readOnly type="text" value={username} />
        <Input autoComplete="current-password" error={status === 403 ? t('profile.errors.wrong') : shown.current} label={t('profile.current')} maxLength={128} onChange={(e) => set({ current: e.target.value })} type="password" value={form.current} />
        <Input autoComplete="new-password" error={shown.next} label={t('profile.next')} maxLength={128} onChange={(e) => set({ next: e.target.value })} type="password" value={form.next} />
        <Input autoComplete="new-password" error={shown.repeat} label={t('profile.repeat')} maxLength={128} onChange={(e) => set({ repeat: e.target.value })} type="password" value={form.repeat} />
        {change.isError && status !== 403 && (
          <p className="login-notice login-notice--error" role="alert">
            {change.error instanceof NetworkError
              ? t('login.networkError')
              : status === 429
                ? t('account.login.locked')
                : t('login.genericError')}
          </p>
        )}
        <div className="profile-form__end">
          <Button loading={change.isPending} type="submit">{t('profile.change')}</Button>
          <p role="status">{change.isSuccess && t('profile.changed')}</p>
        </div>
      </form>
    </GlassCard>
  )
}

import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowLeft, CheckCircle2 } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import pearlMark from '../../assets/pearl.svg'
import { Button } from '../../components/ui/Button'
import { GlassCard } from '../../components/ui/GlassCard'
import { Input } from '../../components/ui/Input'
import { Loading } from '../../components/ui/Loading'
import { Select } from '../../components/ui/Select'
import { usePageTitle } from '../../hooks/usePageTitle'
import { publicApi } from '../../services/public'
import { ApiError, NetworkError } from '../../services/http'

const empty = {
  firstName: '',
  lastName: '',
  username: '',
  gender: 'male' as 'male' | 'female',
  birthDate: '',
  phoneNumber: '',
  password: '',
}

export function RegisterPage() {
  const { t } = useTranslation()
  const [form, setForm] = useState(empty)
  const [today] = useState(() => new Date().toISOString().slice(0, 10))
  usePageTitle(t('account.register.title'))
  const settings = useQuery({
    queryKey: ['public-settings'],
    queryFn: ({ signal }) => publicApi.settings(signal),
    retry: false,
  })
  const mutation = useMutation({ mutationFn: publicApi.register })
  const set = (key: keyof typeof empty, value: string) => setForm((current) => ({ ...current, [key]: value }))

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    mutation.mutate({
      ...form,
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      username: form.username.trim(),
      phoneNumber: form.phoneNumber.trim(),
    })
  }

  const error = mutation.error
  const errorText =
    error instanceof NetworkError
      ? t('login.networkError')
      : error instanceof ApiError
        ? error.message
        : error
          ? t('login.genericError')
          : null

  return (
    <main className="login-page">
      <div className="login-form-wrap account-page">
        <GlassCard className="login-card">
          <div className="login-card__heading">
            <img alt="" className="login-card__mark" height="40" src={pearlMark} width="40" />
            <p className="eyebrow">{settings.data?.appName ?? t('brand')}</p>
            <h2>{t('account.register.title')}</h2>
            <p className="login-card__subtitle">{t('account.register.subtitle')}</p>
          </div>

          {settings.isPending ? (
            <Loading label={t('common.loading')} />
          ) : !settings.data?.registrationEnabled ? (
            <p className="login-notice login-notice--error" role="status">{t('account.register.closed')}</p>
          ) : mutation.isSuccess ? (
            <div className="account-done" role="status">
              <CheckCircle2 aria-hidden="true" size={28} />
              <p>{mutation.data.requiresApproval ? t('account.register.pending') : t('account.register.done')}</p>
              <Link className="account-link" to="/login">{t('account.register.toLogin')}</Link>
            </div>
          ) : (
            <form className="login-form account-form" onSubmit={submit}>
              <div className="account-form__grid">
                <Input autoComplete="given-name" label={t('account.fields.firstName')} maxLength={32} onChange={(e) => set('firstName', e.target.value)} required value={form.firstName} />
                <Input autoComplete="family-name" label={t('account.fields.lastName')} maxLength={32} onChange={(e) => set('lastName', e.target.value)} required value={form.lastName} />
                <Input autoComplete="username" label={t('account.fields.username')} maxLength={64} minLength={3} onChange={(e) => set('username', e.target.value)} required value={form.username} />
                <Input autoComplete="tel" label={t('account.fields.phone')} maxLength={32} onChange={(e) => set('phoneNumber', e.target.value)} required type="tel" value={form.phoneNumber} />
                <Select
                  label={t('account.fields.gender')}
                  onChange={(e) => set('gender', e.target.value)}
                  options={[
                    { value: 'male', label: t('account.gender.male') },
                    { value: 'female', label: t('account.gender.female') },
                  ]}
                  value={form.gender}
                />
                <Input label={t('account.fields.birthDate')} max={today} onChange={(e) => set('birthDate', e.target.value)} required type="date" value={form.birthDate} />
              </div>
              <Input autoComplete="new-password" label={t('account.fields.password')} maxLength={128} onChange={(e) => set('password', e.target.value)} required type="password" value={form.password} />
              {errorText && <p className="login-notice login-notice--error" role="alert">{errorText}</p>}
              <Button className="login-submit" loading={mutation.isPending} type="submit">
                {t('account.register.submit')}
              </Button>
            </form>
          )}

          <Link className="account-back" to="/login">
            <ArrowLeft aria-hidden="true" size={16} />
            {t('account.register.toLogin')}
          </Link>
        </GlassCard>
      </div>
    </main>
  )
}

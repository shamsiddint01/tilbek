import { useMutation, useQuery } from '@tanstack/react-query'
import { Eye, EyeOff, KeyRound, UserRound } from 'lucide-react'
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import pearlMark from '../assets/pearl.svg'
import { Button } from '../components/ui/Button'
import { GlassCard } from '../components/ui/GlassCard'
import { Input } from '../components/ui/Input'
import { usePageTitle } from '../hooks/usePageTitle'
import { publicApi } from '../services/admin'
import { NotAdministratorError, signIn } from '../services/auth'
import { getAuthSession } from '../services/auth-session'
import { Atlas } from '../theme/Atlas'
import { ThemeToggle } from '../theme/ThemeToggle'
import { ApiError, NetworkError } from '../services/http'

function errorKey(error: unknown) {
  if (error instanceof NotAdministratorError) return 'login.notAdmin' as const
  if (error instanceof NetworkError) return 'login.networkError' as const
  if (!(error instanceof ApiError)) return 'login.genericError' as const
  if (error.status === 401) return 'login.invalidCredentials' as const
  if (error.status === 400) return 'login.invalidRequest' as const
  if (error.status === 429) return 'sa.login.locked' as const
  if (error.status === 503) return 'sa.login.maintenance' as const
  if (error.status === 403) {
    if (/suspended/i.test(error.message)) return 'sa.login.suspended' as const
    if (/inactive/i.test(error.message)) return 'sa.login.inactive' as const
    return 'login.forbidden' as const
  }
  return error.status >= 500 ? ('login.serverError' as const) : ('login.genericError' as const)
}

export function LoginPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  usePageTitle(t('login.title'))
  const settings = useQuery({
    queryKey: ['public-settings'],
    queryFn: ({ signal }) => publicApi.settings(signal),
    retry: false,
  })
  const mutation = useMutation({
    mutationFn: signIn,
    onSuccess: () => navigate('/', { replace: true }),
  })

  if (getAuthSession()) return <Navigate replace to="/" />

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    mutation.mutate({ login: login.trim(), password })
  }

  return (
    <main className="admin-login">
      <div className="login-tools">
        <ThemeToggle />
      </div>
      <div className="admin-login__cloth">
        <Atlas repeat={260} word={settings.data?.appName ?? t('brand')} />
      </div>
      <GlassCard className="login-card">
        <div className="login-card__heading">
          <img alt="" className="login-card__mark" height="40" src={pearlMark} width="40" />
          <h1>{t('login.title')}</h1>
          <p className="login-card__subtitle">{t('login.subtitle')}</p>
        </div>
        <form className="login-form" onSubmit={submit}>
          <Input
            autoComplete="username"
            label={t('login.username')}
            leadingIcon={<UserRound size={18} />}
            maxLength={128}
            onChange={(event) => setLogin(event.target.value)}
            required
            value={login}
          />
          <Input
            autoComplete="current-password"
            label={t('login.password')}
            leadingIcon={<KeyRound size={18} />}
            maxLength={128}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={t('login.passwordPlaceholder')}
            required
            trailingAction={
              <button
                aria-label={passwordVisible ? t('login.hidePassword') : t('login.showPassword')}
                className="password-toggle"
                onClick={() => setPasswordVisible((visible) => !visible)}
                type="button"
              >
                {passwordVisible ? <EyeOff aria-hidden="true" size={18} /> : <Eye aria-hidden="true" size={18} />}
              </button>
            }
            type={passwordVisible ? 'text' : 'password'}
            value={password}
          />
          {mutation.isError ? (
            <p className="login-notice login-notice--error" role="alert">{t(errorKey(mutation.error))}</p>
          ) : (
            searchParams.get('expired') === '1' && (
              <p className="login-notice" role="status">{t('sa.login.expired')}</p>
            )
          )}
          <Button className="admin-login__submit" loading={mutation.isPending} type="submit">
            {t('login.submit')}
          </Button>
        </form>
      </GlassCard>
    </main>
  )
}

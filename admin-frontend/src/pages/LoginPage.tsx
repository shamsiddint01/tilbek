import { useMutation, useQuery } from '@tanstack/react-query'
import { Eye, EyeOff, KeyRound, UserRound } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import pearlMark from '../assets/pearl.svg'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Select } from '../components/ui/Select'
import { usePageTitle } from '../hooks/usePageTitle'
import { chooseLocale } from '../i18n'
import { publicApi } from '../services/admin'
import { NotAdministratorError, signIn } from '../services/auth'
import { getAuthSession } from '../services/auth-session'
import { ThemeToggle } from '../theme/ThemeToggle'
import { ApiError, NetworkError } from '../services/http'
import { LoginPearl } from './login/LoginPearl'

/** The free server sleeps; after this long the page says why nothing happens. */
const longWait = 5000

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
  const { i18n, t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [login, setLogin] = useState('')
  const [password, setPassword] = useState('')
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [stirs, setStirs] = useState(0)
  const [isSlow, setIsSlow] = useState(false)
  usePageTitle(t('login.title'))
  // Asking for the settings also wakes the server while the form is filled in.
  const settings = useQuery({
    queryKey: ['public-settings'],
    queryFn: ({ signal }) => publicApi.settings(signal),
    retry: false,
  })
  const mutation = useMutation({
    mutationFn: signIn,
    onSuccess: () => navigate('/', { replace: true }),
  })
  const { isPending } = mutation

  useEffect(() => {
    if (!isPending) return
    const timer = window.setTimeout(() => setIsSlow(true), longWait)
    return () => {
      window.clearTimeout(timer)
      setIsSlow(false)
    }
  }, [isPending])

  if (getAuthSession()) return <Navigate replace to="/" />

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    mutation.mutate({ login: login.trim(), password })
  }

  return (
    <main className="admin-login">
      <LoginPearl isBusy={isPending} stirs={stirs} />
      <header className="admin-login__bar">
        <p className="admin-login__brand">
          <img alt="" height="34" src={pearlMark} width="34" />
          {settings.data?.appName ?? t('brand')}
        </p>
        <div className="admin-login__tools">
          <Select
            className="language-select"
            label={t('layout.language')}
            onChange={(event) => chooseLocale(event.target.value)}
            options={[
              { value: 'uz', label: t('common.languageUz') },
              { value: 'en', label: t('common.languageEn') },
              { value: 'ru', label: t('common.languageRu') },
            ]}
            value={i18n.language}
          />
          <ThemeToggle />
        </div>
      </header>
      <div className="admin-login__panel">
        <h1>{t('login.title')}</h1>
        <p className="admin-login__lead">{t('login.subtitle')}</p>
        <form className="login-form" onInput={() => setStirs((count) => count + 1)} onSubmit={submit}>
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
          {isSlow && <p className="login-notice" role="status">{t('sa.login.waking')}</p>}
          <Button className="admin-login__submit" loading={isPending} type="submit">
            {t('login.submit')}
          </Button>
        </form>
      </div>
    </main>
  )
}

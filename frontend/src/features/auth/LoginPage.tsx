import { useMemo, useState } from 'react'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Eye, EyeOff, KeyRound, UserRound } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { Button } from '../../components/ui/Button'
import { Snow } from '../../components/snow/Snow.tsx'
import { SnowToggle } from '../../components/snow/SnowToggle'
import { WordDeck } from '../../components/words/WordDeck'
import { GlassCard } from '../../components/ui/GlassCard'
import { Input } from '../../components/ui/Input'
import { usePageTitle } from '../../hooks/usePageTitle'
import { ThemeToggle } from '../../theme/ThemeToggle'
import pearlMark from '../../assets/pearl.svg'
import { signIn } from '../../services/auth'
import { isDemoMode } from '../../services/demo-mode'
import { ApiError, NetworkError } from '../../services/http'
import { publicApi } from '../../services/public'

const deckWords = [
  { word: 'apple', translation: 'olma' },
  { word: 'butterfly', translation: 'kapalak' },
  { word: 'football', translation: 'futbol' },
  { word: 'cloud', translation: 'bulut' },
  { word: 'cheese', translation: 'pishloq' },
].map((card, id) => ({ ...card, id }))

interface LoginFormValues {
  username: string
  password: string
}

export function LoginPage() {
  const [passwordVisible, setPasswordVisible] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { state } = useLocation() as { state: { from?: string } | null }
  const signInMutation = useMutation({ mutationFn: signIn })
  const [searchParams] = useSearchParams()
  const sessionExpired = searchParams.get('expired') === '1'
  const publicSettings = useQuery({
    queryKey: ['public-settings'],
    queryFn: ({ signal }) => publicApi.settings(signal),
    staleTime: 5 * 60_000,
    retry: false,
  })
  usePageTitle(t('login.title'))

  const schema = useMemo(
    () =>
      z.object({
        username: z
          .string()
          .trim()
          .min(1, t('login.usernameRequired'))
          .max(128),
        password: z.string().min(1, t('login.passwordRequired')).max(128),
      }),
    [t],
  )

  const {
    formState: { errors, isSubmitting },
    handleSubmit,
    register,
  } = useForm<LoginFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { username: '', password: '' },
    mode: 'onTouched',
  })

  async function onSubmit(values: LoginFormValues) {
    setLoginError(null)
    try {
      await signInMutation.mutateAsync({
        login: values.username.trim(),
        password: values.password,
      })
      navigate(state?.from ?? '/dashboard', { replace: true })
    } catch (error) {
      if (error instanceof NetworkError) {
        setLoginError(t('login.networkError'))
      } else if (error instanceof ApiError && error.status === 401) {
        setLoginError(t('login.invalidCredentials'))
      } else if (error instanceof ApiError && error.status === 400) {
        setLoginError(t('login.invalidRequest'))
      } else if (error instanceof ApiError && error.status === 403) {
        setLoginError(
          /suspended/i.test(error.message)
            ? t('account.login.suspended')
            : /inactive/i.test(error.message)
              ? t('account.login.inactive')
              : t('login.forbidden'),
        )
      } else if (error instanceof ApiError && error.status === 429) {
        setLoginError(t('account.login.locked'))
      } else if (error instanceof ApiError && error.status === 503) {
        setLoginError(error.message || t('account.login.maintenance'))
      } else if (error instanceof ApiError && error.status >= 500) {
        setLoginError(t('login.serverError'))
      } else {
        setLoginError(t('login.genericError'))
      }
    }
  }

  return (
    <main className="login-page">
      <div className="login-tools">
        <SnowToggle />
        <ThemeToggle />
      </div>
      <section className="login-intro">
        <Snow />
        <Link aria-label={t('brand')} className="brand-lockup login-brand" to="/">
          <img alt="" className="brand-lockup__mark" height="42" src={pearlMark} width="42" />
          <span className="brand-lockup__text">
            <strong>{t('brand')}</strong>
            <span>{t('brandTagline')}</span>
          </span>
        </Link>
        <p className="login-words">{t('atlas.loginWords')}</p>
        <WordDeck words={deckWords} />
      </section>

      <div className="login-form-wrap">
        <GlassCard className="login-card">
          <div className="login-card__heading">
            <h2>{t('login.title')}</h2>
            <p className="login-card__subtitle">{t('login.subtitle')}</p>
          </div>

          {sessionExpired && !loginError && (
            <p className="login-notice" role="status">{t('account.login.expired')}</p>
          )}
          {publicSettings.data?.maintenanceMode && (
            <p className="login-notice login-notice--error" role="status">
              {publicSettings.data.maintenanceMessage || t('account.login.maintenance')}
            </p>
          )}

          <form
            className="login-form"
            noValidate
            onSubmit={handleSubmit(onSubmit)}
          >
            <Input
              autoComplete="username"
              error={errors.username?.message}
              label={t('login.username')}
              leadingIcon={<UserRound size={18} />}
              placeholder={t('login.usernamePlaceholder')}
              {...register('username')}
            />
            <Input
              autoComplete="current-password"
              error={errors.password?.message}
              label={t('login.password')}
              leadingIcon={<KeyRound size={18} />}
              placeholder={t('login.passwordPlaceholder')}
              type={passwordVisible ? 'text' : 'password'}
              trailingAction={
                <button
                  aria-label={
                    passwordVisible
                      ? t('login.hidePassword')
                      : t('login.showPassword')
                  }
                  className="password-toggle"
                  onClick={() => setPasswordVisible((visible) => !visible)}
                  type="button"
                >
                  {passwordVisible ? (
                    <EyeOff aria-hidden="true" size={18} />
                  ) : (
                    <Eye aria-hidden="true" size={18} />
                  )}
                </button>
              }
              {...register('password')}
            />

            {loginError && (
              <p className="login-notice login-notice--error" role="alert">
                {loginError}
              </p>
            )}

            <Button
              className="login-submit transition-colors duration-200"
              loading={isSubmitting || signInMutation.isPending}
              type="submit"
            >
              <span>{isSubmitting ? t('login.submitting') : t('login.submit')}</span>
            </Button>
          </form>

          {publicSettings.data?.registrationEnabled && (
            <p className="login-register">
              {t('account.register.prompt')} <Link to="/register">{t('account.register.link')}</Link>
            </p>
          )}

          {publicSettings.data?.supportEmail && (
            <p className="login-register">
              {t('account.login.support')}{' '}
              <a href={`mailto:${publicSettings.data.supportEmail}`}>{publicSettings.data.supportEmail}</a>
            </p>
          )}

          {isDemoMode() && (
            <p className="login-demo-credentials">{t('login.demoCredentials')}</p>
          )}
        </GlassCard>
      </div>
    </main>
  )
}

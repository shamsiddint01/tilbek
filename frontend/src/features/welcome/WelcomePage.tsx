import { useQuery } from '@tanstack/react-query'
import * as m from 'motion/react-m'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate } from 'react-router-dom'
import pearlMark from '../../assets/pearl.svg'
import { Snow } from '../../components/snow/Snow.tsx'
import { SnowCap } from '../../components/snow/SnowCap'
import { SnowToggle } from '../../components/snow/SnowToggle'
import { Select } from '../../components/ui/Select'
import { WordDeck } from '../../components/words/WordDeck'
import { usePageTitle } from '../../hooks/usePageTitle'
import { chooseLocale } from '../../i18n'
import { getAuthSession } from '../../services/auth-session'
import { publicApi } from '../../services/public'
import { ThemeToggle } from '../../theme/ThemeToggle'
import { isSupportedLocale } from '../../types'
import { miniGames } from '../games/mini-games'
import '../games/games.css'
import { TryReview } from './TryReview'
import './welcome.css'

const sections = ['features', 'steps', 'questions'] as const
const steps = ['choose', 'find', 'repeat'] as const
const questions = ['learned', 'missed', 'phone'] as const

const deckWords = [
  { word: 'book', translation: 'kitob' },
  { word: 'apple', translation: 'olma' },
  { word: 'football', translation: 'futbol' },
  { word: 'cloud', translation: 'bulut' },
].map((card, id) => ({ ...card, id }))

/** A drawing of the statistics page, not anyone's results. */
const bars = [38, 55, 46, 72, 64, 88, 100]

const features = [
  { key: 'dictionary', picture: <WordDeck words={deckWords} /> },
  {
    key: 'games',
    picture: (
      <div aria-hidden="true" className="landing-games">
        {miniGames.map(({ key, picture }) => (
          <m.span
            className="solo-games__picture"
            initial="rest"
            key={key}
            viewport={{ amount: 0.8, once: true }}
            whileInView="play"
          >
            {picture}
          </m.span>
        ))}
      </div>
    ),
  },
  {
    key: 'statistics',
    picture: (
      <m.div
        aria-hidden="true"
        className="landing-bars"
        initial="rest"
        transition={{ staggerChildren: 0.06 }}
        viewport={{ amount: 0.4, once: true }}
        whileInView="play"
      >
        {bars.map((height, day) => (
          <m.i
            key={day}
            style={{ height: `${height}%` }}
            transition={{ damping: 18, stiffness: 130, type: 'spring' }}
            variants={{ play: { scaleY: 1 }, rest: { scaleY: 0 } }}
          />
        ))}
      </m.div>
    ),
  },
] as const

/** What a visitor sees before signing in. */
export function WelcomePage() {
  const { i18n, t } = useTranslation()
  usePageTitle(t('welcome.pageTitle'))
  const locale = i18n.resolvedLanguage ?? 'uz'
  const settings = useQuery({
    queryKey: ['public-settings'],
    queryFn: ({ signal }) => publicApi.settings(signal),
    staleTime: 5 * 60_000,
    retry: false,
  })

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  if (getAuthSession()) return <Navigate replace to="/dashboard" />

  const canRegister = settings.data?.registrationEnabled ?? false
  const start = canRegister ? (
    <Link className="button button--primary" to="/register"><SnowCap />{t('welcome.register')}</Link>
  ) : (
    <Link className="button button--primary" to="/login"><SnowCap />{t('welcome.signIn')}</Link>
  )

  return (
    <div className="welcome">
      <header className="welcome__bar">
        <Link className="brand-lockup" to="/">
          <img alt="" className="brand-lockup__mark" height="40" src={pearlMark} width="40" />
          <strong>{settings.data?.appName || t('brand')}</strong>
        </Link>
        <nav aria-label={t('layout.workspace')} className="welcome__nav">
          {sections.map((section) => (
            <a href={`#${section}`} key={section}>{t(`welcome.nav.${section}`)}</a>
          ))}
        </nav>
        <div className="welcome__tools">
          <Select
            className="language-select"
            label={t('welcome.language')}
            onChange={(event) => {
              if (isSupportedLocale(event.target.value)) chooseLocale(event.target.value)
            }}
            options={[
              { value: 'uz', label: t('common.languageUz') },
              { value: 'en', label: t('common.languageEn') },
              { value: 'ru', label: t('common.languageRu') },
            ]}
            value={locale}
          />
          <SnowToggle />
          <ThemeToggle />
          <Link className="button button--secondary" to="/login">{t('welcome.signIn')}</Link>
        </div>
      </header>

      <main>
        <section className="welcome__hero">
          <Snow />
          <div>
            <h1>{t('welcome.title')}</h1>
            <p>{t('welcome.lead')}</p>
            <div className="welcome__actions">
              {start}
              <a className="button button--secondary" href="#steps">{t('welcome.seeHow')}</a>
            </div>
          </div>
          <TryReview />
        </section>

        <section aria-labelledby="features-title" className="welcome__section" id="features">
          <h2 id="features-title">{t('welcome.featuresTitle')}</h2>
          {features.map(({ key, picture }) => (
            <article className="feature" key={key}>
              <div className="feature__text">
                <h3>{t(`welcome.features.${key}.title`)}</h3>
                <p>{t(`welcome.features.${key}.text`)}</p>
              </div>
              <div className="feature__picture">{picture}</div>
            </article>
          ))}
        </section>

        <section aria-labelledby="steps-title" className="welcome__section welcome__steps" id="steps">
          <h2 id="steps-title">{t('welcome.stepsTitle')}</h2>
          <ol>
            {steps.map((step, index) => (
              <li key={step}>
                <b aria-hidden="true">{index + 1}</b>
                <h3>{t(`welcome.steps.${step}.title`)}</h3>
                <p>{t(`welcome.steps.${step}.text`)}</p>
              </li>
            ))}
          </ol>
        </section>

        <section
          aria-labelledby="questions-title"
          className="welcome__section welcome__questions"
          id="questions"
        >
          <h2 id="questions-title">{t('welcome.questionsTitle')}</h2>
          <div>
            {questions.map((question) => (
              <details key={question}>
                <summary>{t(`welcome.questions.${question}.title`)}</summary>
                <p>{t(`welcome.questions.${question}.text`)}</p>
              </details>
            ))}
            <details>
              <summary>{t('welcome.questions.account.title')}</summary>
              <p>{t(`welcome.questions.account.${canRegister ? 'open' : 'closed'}`)}</p>
            </details>
          </div>
        </section>

        <section className="welcome__end">
          <h2>{t('welcome.endTitle')}</h2>
          <p>{t('welcome.endHint')}</p>
          {start}
        </section>
      </main>

      <footer className="welcome__footer">
        <strong>{settings.data?.appName || t('brand')}</strong>
        <nav aria-label={t('welcome.pageTitle')}>
          {sections.map((section) => (
            <a href={`#${section}`} key={section}>{t(`welcome.nav.${section}`)}</a>
          ))}
          <Link to="/login">{t('welcome.signIn')}</Link>
        </nav>
        {settings.data?.supportEmail && (
          <p>
            {t('welcome.support')}{' '}
            <a href={`mailto:${settings.data.supportEmail}`}>{settings.data.supportEmail}</a>
          </p>
        )}
      </footer>
    </div>
  )
}

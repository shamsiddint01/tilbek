import { useQuery } from '@tanstack/react-query'
import * as m from 'motion/react-m'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate } from 'react-router-dom'
import pearlMark from '../../assets/pearl.svg'
import pearlDark from '../../assets/pearl/pearl-dark.webp'
import { SnowCap } from '../../components/snow/SnowCap'
import { SnowToggle } from '../../components/snow/SnowToggle'
import { Select } from '../../components/ui/Select'
import { WordDeck } from '../../components/words/WordDeck'
import { photoCredits, photoLicence } from '../../components/words/word-pictures'
import { usePageTitle } from '../../hooks/usePageTitle'
import { chooseLocale } from '../../i18n'
import { getAuthSession } from '../../services/auth-session'
import { publicApi } from '../../services/public'
import { ThemeToggle } from '../../theme/ThemeToggle'
import { isSupportedLocale } from '../../types'
import { miniGames } from '../games/mini-games'
import '../games/games.css'
import { LevelStairs } from './LevelStairs'
import { PearlStory } from './PearlStory'
import { TryReview } from './TryReview'
import './welcome.css'

const sections = ['steps', 'try', 'features', 'questions'] as const
const questions = ['learned', 'missed', 'phone'] as const

const deckWords = [
  { word: 'book', translation: 'kitob' },
  { word: 'apple', translation: 'olma' },
  { word: 'football', translation: 'futbol' },
  { word: 'cloud', translation: 'bulut' },
].map((card, id) => ({ ...card, id }))

/** A drawing of the statistics page, not anyone's results. */
const bars = [38, 55, 46, 72, 64, 88, 100]

const spring = { damping: 18, stiffness: 130, type: 'spring' } as const

/** The tiles lie flat and stand up when they come into view. */
const table = {
  play: { rotateX: 0, transition: { ...spring, delayChildren: 0.25, staggerChildren: 0.18 } },
  rest: { rotateX: 52 },
}

/** Two friends and one race: only a drawing. */
const race = [{ key: 'you', left: '4%' }, { key: 'friend', left: '30%' }] as const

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
        <PearlStory>
          <h1>{t('welcome.title')}</h1>
          <p>{t('welcome.lead')}</p>
          <div className="welcome__actions">
            {start}
            <a className="button button--secondary" href="#try">{t('welcome.tryTitle')}</a>
          </div>
        </PearlStory>

        <section aria-labelledby="try-title" className="welcome__section welcome__try" id="try">
          <h2 id="try-title">{t('welcome.tryTitle')}</h2>
          <TryReview />
        </section>

        <section aria-labelledby="levels-title" className="welcome__section welcome__levels">
          <div>
            <h2 id="levels-title">{t('welcome.levelsTitle')}</h2>
            <p>{t('welcome.levelsLead')}</p>
          </div>
          <LevelStairs />
        </section>

        <section aria-labelledby="features-title" className="welcome__section" id="features">
          <h2 id="features-title">{t('welcome.featuresTitle')}</h2>
          <div className="showcase">
            <article>
              <div className="showcase__deck"><WordDeck words={deckWords} /></div>
              <h3>{t('welcome.features.dictionary.title')}</h3>
              <p>{t('welcome.features.dictionary.text')}</p>
            </article>
            <article>
              <m.div
                aria-hidden="true"
                className="showcase__bars"
                initial="rest"
                transition={{ staggerChildren: 0.06 }}
                viewport={{ amount: 0.4, once: true }}
                whileInView="play"
              >
                {bars.map((height, day) => (
                  <m.i
                    key={day}
                    style={{ height: `${height}%` }}
                    transition={spring}
                    variants={{ play: { scaleY: 1 }, rest: { scaleY: 0 } }}
                  />
                ))}
              </m.div>
              <h3>{t('welcome.features.statistics.title')}</h3>
              <p>{t('welcome.features.statistics.text')}</p>
            </article>
          </div>
        </section>

        <section aria-labelledby="games-title" className="welcome__section welcome__games">
          <h2 id="games-title">{t('welcome.gamesTitle')}</h2>
          <p>{t('welcome.features.games.text')}</p>
          <m.div
            aria-hidden="true"
            className="table"
            initial="rest"
            style={{ transformOrigin: '50% 100%', transformPerspective: 1100 }}
            variants={table}
            viewport={{ amount: 0.35, once: true }}
            whileInView="play"
          >
            {miniGames.map(({ key, picture }) => (
              <m.span
                className="solo-games__picture"
                key={key}
                variants={{ play: { y: 0 }, rest: { y: 60 } }}
                whileHover="rest"
              >
                {picture}
              </m.span>
            ))}
          </m.div>
          <div className="race">
            <div>
              <h3>{t('welcome.friends.title')}</h3>
              <p>{t('welcome.friends.text')}</p>
            </div>
            <m.div
              aria-hidden="true"
              className="race__lanes"
              initial="rest"
              viewport={{ amount: 0.8, once: true }}
              whileInView="play"
            >
              {race.map(({ key, left }, index) => (
                <m.i
                  key={key}
                  transition={{ duration: 1.7 + index * 0.25, ease: [0.3, 0.1, 0.2, 1] }}
                  variants={{
                    play: { clipPath: `inset(0 ${left} 0 0 round 6px)` },
                    rest: { clipPath: 'inset(0 72% 0 0 round 6px)' },
                  }}
                >
                  {t(`welcome.friends.${key}`)}
                </m.i>
              ))}
            </m.div>
          </div>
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
          <img alt="" height="640" loading="lazy" src={pearlDark} width="640" />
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
        <details>
          <summary>{t('habit.photosQuestion')}</summary>
          <p>
            {t('habit.photosAnswer')}{' '}
            <a href={photoLicence} rel="noreferrer" target="_blank">CC BY 2.0</a>
          </p>
          <ul className="photo-credits">
            {photoCredits.map(({ author, source, word }) => (
              <li key={word}>
                <b lang="en">{word}</b>
                <a href={source} rel="noreferrer" target="_blank">{author}</a>
              </li>
            ))}
          </ul>
        </details>
      </footer>
    </div>
  )
}

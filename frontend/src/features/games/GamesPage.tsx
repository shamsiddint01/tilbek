import * as m from 'motion/react-m'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { PopText } from '../../components/motion/PopText'
import { Tilt } from '../../components/motion/Tilt'
import { GlassCard } from '../../components/ui/GlassCard'
import { usePageTitle } from '../../hooks/usePageTitle'
import { getAuthSession } from '../../services/auth-session'
import { ScoreBar } from './friends/ScoreBar'
import { miniGames } from './mini-games'
import './games.css'

/** Without a mouse the pictures play once when the page opens. */
const canPoint = window.matchMedia('(hover: hover)').matches

export function GamesPage() {
  const { t } = useTranslation()
  usePageTitle(t('games.title'))
  const me = getAuthSession()?.username ?? t('games.friends.you')

  return (
    <div className="page-stack">
      <GlassCard className="games-hero">
        <div>
          <h1><PopText text={t('games.title')} /></h1>
          <h2>{t('games.friends.title')}</h2>
          <p>{t('games.friends.how')}</p>
          <Link className="button button--primary" to="/games/friends">{t('games.friends.go')}</Link>
        </div>
        <ol aria-hidden="true" className="players games-hero__race">
          {[
            { name: me, share: 0.94 },
            { name: 'Dilnoza', share: 0.71 },
            { name: 'Jasur', share: 0.46 },
          ].map(({ name, share }, tone) => (
            <li key={name}>
              <b>{name}</b>
              <ScoreBar share={share} tone={tone} />
            </li>
          ))}
        </ol>
      </GlassCard>
      <section aria-labelledby="solo-games" className="solo-games">
        <h2 id="solo-games">{t('games.solo')}</h2>
        <ul>
          {miniGames.map(({ key, picture }, index) => (
            <m.li
              animate={canPoint ? 'rest' : 'play'}
              initial="rest"
              key={key}
              transition={{ delayChildren: canPoint ? 0 : 0.5 + index * 0.5 }}
              whileHover="play"
            >
              <Link to={`/games/${key}`}>
                <Tilt className="solo-games__tilt">
                  <span aria-hidden="true" className="solo-games__picture">{picture}</span>
                </Tilt>
                <strong>{t(`games.${key}.title`)}</strong>
                <span>{t(`games.${key}.how`)}</span>
              </Link>
            </m.li>
          ))}
        </ul>
      </section>
    </div>
  )
}

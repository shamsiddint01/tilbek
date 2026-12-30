import * as m from 'motion/react-m'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { PopText } from '../../components/motion/PopText'
import { Tilt } from '../../components/motion/Tilt'
import { GlassCard } from '../../components/ui/GlassCard'
import { usePageTitle } from '../../hooks/usePageTitle'
import { miniGames } from './mini-games'
import { StarsPicture } from './StarsPicture'
import './games.css'

/** Without a mouse the pictures play once when the page opens. */
const canPoint = window.matchMedia('(hover: hover)').matches

/** The stars game has its place at the top of the page. */
const otherGames = miniGames.filter(({ key }) => key !== 'stars')

export function GamesPage() {
  const { t } = useTranslation()
  usePageTitle(t('games.title'))

  return (
    <div className="page-stack">
      <GlassCard className="games-hero">
        <div>
          <h1><PopText text={t('games.title')} /></h1>
          <h2>{t('games.stars.title')}</h2>
          <p>{t('games.stars.how')}</p>
          <Link className="button button--primary" to="/games/stars">{t('game.start')}</Link>
        </div>
        <m.div animate="play" aria-hidden="true" className="games-hero__picture" initial="rest">
          <StarsPicture end />
        </m.div>
      </GlassCard>
      <section aria-labelledby="solo-games" className="solo-games">
        <h2 id="solo-games">{t('games.more')}</h2>
        <ul>
          {otherGames.map(({ key, picture }, index) => (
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

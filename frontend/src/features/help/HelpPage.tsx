import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { PageHeading } from '../../components/layout/PageHeading'
import { GlassCard } from '../../components/ui/GlassCard'
import { photoCredits, photoLicence } from '../../components/words/word-pictures'
import { usePageTitle } from '../../hooks/usePageTitle'

const guides = [
  { key: 'dictionary', to: '/dictionary' },
  { key: 'progress', to: '/statistics' },
  { key: 'collections', to: '/vocabulary' },
] as const

export function HelpPage() {
  const { t } = useTranslation()
  usePageTitle(t('help.title'))

  return (
    <div className="page-stack">
      <PageHeading description={t('help.subtitle')} title={t('help.title')} />

      <GlassCard>
        <ul aria-label={t('help.gettingStarted')} className="help-guides">
          {guides.map(({ key, to }) => (
            <li key={key}>
              <Link to={to}>{t(`help.guides.${key}.title`)}</Link>
              <p>{t(`help.guides.${key}.description`)}</p>
            </li>
          ))}
        </ul>
      </GlassCard>

      <GlassCard className="help-faq">
        <h2>{t('help.faqTitle')}</h2>
        <div className="faq-list">
          {(['search', 'meaning', 'progress', 'favorites', 'password', 'support'] as const).map((item) => (
            <details className="faq-item" key={item}>
              <summary>{t(`help.faq.${item}.question`)}</summary>
              <p>{t(`help.faq.${item}.answer`)}</p>
            </details>
          ))}
          <details className="faq-item">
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
        </div>
      </GlassCard>
    </div>
  )
}

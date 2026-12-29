import { Download } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useInstall } from '../../lib/install'
import { Modal } from '../ui/Modal'
import './install.css'

/** Puts the site among the apps of a phone or computer. Hidden where that is not possible. */
export function InstallApp() {
  const { t } = useTranslation()
  const { ask, way } = useInstall()
  const [areStepsOpen, setAreStepsOpen] = useState(false)
  if (!way) return null
  return (
    <>
      <button
        className="install-app"
        onClick={() => (way === 'ask' ? void ask() : setAreStepsOpen(true))}
        type="button"
      >
        <Download aria-hidden="true" size={19} strokeWidth={1.8} />
        {t('install.button')}
      </button>
      <Modal onClose={() => setAreStepsOpen(false)} open={areStepsOpen} title={t('install.title')}>
        <ol className="install-steps">
          <li>{t('install.share')}</li>
          <li>{t('install.add')}</li>
          <li>{t('install.confirm')}</li>
        </ol>
      </Modal>
    </>
  )
}

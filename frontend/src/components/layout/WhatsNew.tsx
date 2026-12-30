import { Sparkles, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { getAuthSession } from '../../services/auth-session'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import './whats-new.css'

/** Change it together with the list below, and everyone sees the message again. */
const edition = '2026-12-30-achievements'
/** After this day the message is no longer news. */
const isOld = new Date() > new Date(2027, 0, 31, 23, 59)

const items: { key: 'achievements' | 'speaking' | 'goal' | 'listening' | 'level' | 'install' | 'dictionary'; to?: string }[] = [
  { key: 'achievements', to: '/achievements' },
  { key: 'speaking', to: '/practice' },
  { key: 'goal', to: '/dashboard' },
  { key: 'listening', to: '/games/listening' },
  { key: 'level', to: '/level-test' },
  { key: 'dictionary', to: '/dictionary' },
  { key: 'install' },
]

/** Tells everyone once, in their own language, what was added. Closed for each account on this browser. */
export function WhatsNew() {
  const { t } = useTranslation()
  const storageKey = `blackpearl.whats-new.${getAuthSession()?.username ?? ''}`
  const [seen, setSeen] = useState(() => window.localStorage.getItem(storageKey))
  const [isOpen, setIsOpen] = useState(false)
  if (seen === edition || isOld) return null

  function close() {
    window.localStorage.setItem(storageKey, edition)
    setSeen(edition)
  }

  return (
    <div className="whats-new">
      <Sparkles aria-hidden="true" size={20} strokeWidth={1.8} />
      <p>{t('whatsNew.bar')}</p>
      <Button onClick={() => setIsOpen(true)} type="button" variant="secondary">
        {t('whatsNew.open')}
      </Button>
      <button aria-label={t('common.close')} className="icon-button" onClick={close} type="button">
        <X aria-hidden="true" size={18} />
      </button>
      <Modal onClose={close} open={isOpen} title={t('whatsNew.title')}>
        <ul className="whats-new__list">
          {items.map(({ key, to }) => (
            <li key={key}>
              <h3>
                {to ? (
                  <Link onClick={close} to={to}>{t(`whatsNew.${key}.title`)}</Link>
                ) : (
                  t(`whatsNew.${key}.title`)
                )}
              </h3>
              <p>{t(`whatsNew.${key}.text`)}</p>
            </li>
          ))}
        </ul>
      </Modal>
    </div>
  )
}

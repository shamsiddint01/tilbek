import { Megaphone, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import './announcement.css'

const STORAGE_KEY = 'blackpearl.closed-announcement'

/** A message from the Super Admin. Once closed it stays away until its text changes. */
export function Announcement({ text }: { text: string }) {
  const { t } = useTranslation()
  const [closed, setClosed] = useState(() => window.localStorage.getItem(STORAGE_KEY))
  if (!text || text === closed) return null

  function close() {
    window.localStorage.setItem(STORAGE_KEY, text)
    setClosed(text)
  }

  return (
    <div className="announcement" role="status">
      <Megaphone aria-hidden="true" size={18} />
      <p dir="auto">{text}</p>
      <button aria-label={t('common.close')} className="icon-button" onClick={close} type="button">
        <X aria-hidden="true" size={18} />
      </button>
    </div>
  )
}

import { BookOpen, KeyRound, LogIn, Settings2, ShieldAlert, UserRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { AuditLogEntry } from '../services/admin'
import { isContentAction, useActionLabel, useFormatters } from './admin-utils'

function iconFor(action: string) {
  if (isContentAction(action)) return BookOpen
  if (action.startsWith('auth.')) return LogIn
  if (action.startsWith('security.')) return ShieldAlert
  if (action.startsWith('settings.')) return Settings2
  return action.startsWith('user.') ? UserRound : KeyRound
}

/** The latest events, newest first. `own` is the user whose page this is on. */
export function ActivityList({ entries, own }: { entries: AuditLogEntry[]; own?: { id: number; username: string } }) {
  const { t } = useTranslation()
  const fmt = useFormatters()
  const actionLabel = useActionLabel()
  if (entries.length === 0) return <p className="sa-muted">{t('sa.audit.empty')}</p>

  /** Who did it, and to what, without naming the same person twice. */
  const people = (entry: AuditLogEntry) => {
    const actor = entry.actorUsername
    const target = entry.targetLabel?.replace(/^@/, '')
    return [
      own && entry.actorId === own.id ? null : actor ? `@${actor}` : t('sa.audit.system'),
      target && target !== actor && target !== own?.username ? target : null,
    ].filter((name) => name !== null)
  }

  return (
    <ul className="sa-timeline">
      {entries.map((entry) => {
        const Icon = iconFor(entry.action)
        const who = people(entry)
        return (
          <li className={entry.success ? undefined : 'sa-timeline--failed'} key={entry.id}>
            <span aria-hidden="true" className="sa-dot-icon"><Icon size={17} /></span>
            <span className="sa-timeline__text">
              <strong>{actionLabel(entry.action)}</strong>
              {who.length > 0 && (
                <span className="sa-muted">
                  {who.map((name, index) => <span key={index}>{index > 0 && ', '}<bdi>{name}</bdi></span>)}
                </span>
              )}
            </span>
            <time dateTime={entry.createdAt} title={fmt.dateTime(entry.createdAt)}>{fmt.ago(entry.createdAt)}</time>
          </li>
        )
      })}
    </ul>
  )
}

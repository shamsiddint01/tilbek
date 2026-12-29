import type { ReactNode } from 'react'
import { GlassCard } from './GlassCard'

/** A card with a heading, a short note and one action. */
export function Panel({ action, children, note, title }: { title: string; note?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <GlassCard className="sa-card">
      <div className="sa-card__head">
        <div>
          <h2>{title}</h2>
          {note && <p className="sa-muted sa-card__note">{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </GlassCard>
  )
}

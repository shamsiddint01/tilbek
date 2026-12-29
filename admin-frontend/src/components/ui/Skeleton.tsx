interface SkeletonRowsProps {
  label: string
  rows?: number
}

/** Stands in for a table until its rows arrive. */
export function SkeletonRows({ label, rows = 8 }: SkeletonRowsProps) {
  return (
    <div aria-label={label} className="skeleton-rows" role="status">
      {Array.from({ length: rows }, (_, row) => (
        <div aria-hidden="true" key={row}>
          {[70, 60, 50, 40].map((width) => (
            <span className="skeleton" key={width} style={{ width: `${width - (row % 3) * 9}%` }} />
          ))}
        </div>
      ))}
    </div>
  )
}

/** Stands in for a card or a chart. */
export function SkeletonBlock({ label }: { label?: string }) {
  return <span aria-label={label} className="skeleton skeleton-block" role={label && 'status'} />
}

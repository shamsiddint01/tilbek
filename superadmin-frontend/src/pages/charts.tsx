import { useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { cn } from '../lib/cn'

const HEIGHT = 260
const PAD = { top: 12, right: 24, bottom: 32, left: 46 }
const BASE = HEIGHT - PAD.bottom
const TIP_WIDTH = 180

interface Series {
  label: string
  values: number[]
}

interface Plot {
  /** Middle of the place that belongs to an entry. */
  x: (index: number) => number
  y: (value: number) => number
  slot: number
  read: number | null
}

interface ChartProps {
  label: string
  names: string[]
  series: Series[]
  /** Highest point of the marks. */
  max: number
  /** Marks at the edges sit on the edge instead of inside a slot. */
  edges?: boolean
  children: (plot: Plot) => ReactNode
}

/** Whole, round steps: 1, 2, 5, 10, 20, 50 and so on. */
function stepFor(max: number) {
  const rough = Math.max(1, max / 4)
  const power = 10 ** Math.floor(Math.log10(rough))
  return power * ([1, 2, 5].find((step) => step * power >= rough) ?? 10)
}

/** Axes, the reading line and its note. Follows the mouse, a finger or the arrow keys. */
function Chart({ children, edges = false, label, max, names, series }: ChartProps) {
  const frame = useRef<HTMLElement>(null)
  const [width, setWidth] = useState(0)
  const [read, setRead] = useState<number | null>(null)

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    observer.observe(frame.current!)
    return () => observer.disconnect()
  }, [])

  const count = names.length
  const inner = Math.max(1, width - PAD.left - PAD.right)
  const step = stepFor(max)
  const top = Math.max(step, Math.ceil(max / step) * step)
  const slot = edges ? inner / Math.max(1, count - 1) : inner / Math.max(1, count)
  const x = (index: number) => PAD.left + slot * (edges ? index : index + 0.5)
  const y = (value: number) => BASE - (value / top) * (BASE - PAD.top)
  const every = Math.max(1, Math.ceil(count / Math.max(1, Math.floor(inner / 84))))
  const nearest = (clientX: number) => {
    const place = (clientX - frame.current!.getBoundingClientRect().left - PAD.left) / slot
    return Math.min(count - 1, Math.max(0, edges ? Math.round(place) : Math.floor(place)))
  }

  return (
    <figure
      aria-label={label}
      className={cn('sa-chart', read !== null && 'sa-chart--reading')}
      onBlur={() => setRead(null)}
      onKeyDown={(event) => {
        const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
        if (!move || !count) return
        event.preventDefault()
        setRead((current) => Math.min(count - 1, Math.max(0, (current ?? count) + move)))
      }}
      onPointerDown={(event) => count && setRead(nearest(event.clientX))}
      onPointerLeave={() => setRead(null)}
      onPointerMove={(event) => count && setRead(nearest(event.clientX))}
      ref={frame}
      tabIndex={0}
    >
      <svg aria-hidden="true">
        {width > 0 && (
          <>
            {Array.from({ length: Math.round(top / step) + 1 }, (_, index) => index * step).map((tick) => (
              <g key={tick}>
                <line className="sa-chart__grid" x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} />
                <text className="sa-chart__axis" textAnchor="end" x={PAD.left - 10} y={y(tick) + 5}>{tick}</text>
              </g>
            ))}
            {names.map((name, index) =>
              index % every === 0 && (
                <text className="sa-chart__axis" key={index} textAnchor="middle" x={x(index)} y={HEIGHT - 6}>{name}</text>
              ),
            )}
            {children({ read, slot, x, y })}
          </>
        )}
      </svg>
      {read !== null && (
        <div
          className="sa-chart__tip"
          role="status"
          style={{
            transform: `translate(${Math.min(width - TIP_WIDTH, Math.max(0, x(read) + (x(read) > width / 2 ? -TIP_WIDTH - 14 : 14)))}px, 0)`,
          }}
        >
          {names[read]}
          {series.map((item, index) => (
            <div key={item.label}>
              {series.length > 1 && <i className={index ? 'is-alt' : undefined} />}
              <b>{item.values[read]}</b> {item.label}
            </div>
          ))}
        </div>
      )}
      <table className="sr-only">
        <caption>{label}</caption>
        <thead>
          <tr><td />{series.map((item) => <th key={item.label} scope="col">{item.label}</th>)}</tr>
        </thead>
        <tbody>
          {names.map((name, index) => (
            <tr key={index}>
              <th scope="row">{name}</th>
              {series.map((item) => <td key={item.label}>{item.values[index]}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  )
}

/** One number over time. The line draws itself once. */
export function LineChart({
  formatX,
  label,
  points,
  unit,
}: {
  points: { x: string; y: number }[]
  label: string
  /** What is counted, for the note at the reading line. */
  unit: string
  formatX: (x: string) => string
}) {
  const values = points.map((point) => point.y)
  return (
    <Chart edges label={label} max={Math.max(1, ...values)} names={points.map((point) => formatX(point.x))} series={[{ label: unit, values }]}>
      {({ read, x, y }) => {
        const line = values.map((value, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)},${y(value).toFixed(1)}`).join('')
        const spot = read ?? values.length - 1
        return values.length > 0 && (
          <>
            <path className="sa-chart__area" d={`${line}L${x(values.length - 1)},${BASE}L${x(0)},${BASE}Z`} />
            {read !== null && <line className="sa-chart__cross" x1={x(read)} x2={x(read)} y1={PAD.top} y2={BASE} />}
            <path className="sa-chart__line" d={line} pathLength={1} />
            <circle className="sa-chart__dot" cx={x(spot)} cy={y(values[spot])} r={5.5} />
          </>
        )
      }}
    </Chart>
  )
}

/** A column with round upper corners. */
function column(x: number, y: number, width: number, height: number) {
  const r = Math.min(4, height, width / 2)
  return `M${x},${y + height}v${r - height}q0,${-r} ${r},${-r}h${width - 2 * r}q${r},0 ${r},${r}v${height - r}z`
}

/** Two numbers per day, one on top of the other. */
export function BarChart({
  bars,
  formatX,
  label,
  seriesLabels,
}: {
  bars: { x: string; a: number; b: number }[]
  label: string
  formatX: (x: string) => string
  seriesLabels: [string, string]
}) {
  return (
    <Chart
      label={label}
      max={Math.max(1, ...bars.map((bar) => bar.a + bar.b))}
      names={bars.map((bar) => formatX(bar.x))}
      series={[
        { label: seriesLabels[0], values: bars.map((bar) => bar.a) },
        { label: seriesLabels[1], values: bars.map((bar) => bar.b) },
      ]}
    >
      {({ read, slot, x, y }) => {
        const width = Math.min(24, slot * 0.6)
        return bars.map((bar, index) => {
          const left = x(index) - width / 2
          const seam = bar.a > 0 && bar.b > 0 ? 2 : 0
          return (
            <g
              className={cn('sa-chart__bars', read === index && 'sa-chart__bars--read')}
              key={bar.x}
              style={{ animationDelay: `${index * 30}ms`, transformOrigin: `0 ${BASE}px` }}
            >
              {bar.a > 0 && (
                bar.b > 0
                  ? <rect className="sa-chart__bar" height={BASE - y(bar.a)} width={width} x={left} y={y(bar.a)} />
                  : <path className="sa-chart__bar" d={column(left, y(bar.a), width, BASE - y(bar.a))} />
              )}
              {bar.b > 0 && (
                <path
                  className="sa-chart__bar--alt"
                  d={column(left, y(bar.a + bar.b), width, Math.max(1, y(bar.a) - y(bar.a + bar.b) - seam))}
                />
              )}
            </g>
          )
        })
      }}
    </Chart>
  )
}

/** Names the two colours of a bar chart. */
export function ChartLegend({ labels }: { labels: [string, string] }) {
  return (
    <div aria-hidden="true" className="sa-legend">
      <span><i />{labels[0]}</span>
      <span><i className="is-alt" />{labels[1]}</span>
    </div>
  )
}

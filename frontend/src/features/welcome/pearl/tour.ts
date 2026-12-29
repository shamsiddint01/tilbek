import { MathUtils } from 'three'

const { lerp, smootherstep } = MathUtils

/** The story told without scrolling: at this second, this place. */
const stops = [
  [0, 0],
  [8, 0],
  [10.5, 1],
  [14, 1],
  [16, 1.86],
  [18.4, 2.24],
  [20.4, 2.24],
  [25, 3.5],
  [26.4, 3.5],
] as const

export const tourLength = stops[stops.length - 1][0]

export function tourAt(second: number) {
  const next = stops.findIndex(([time]) => time > second)
  if (next < 1) return stops[next === 0 ? 0 : stops.length - 1][1]
  const [[start, from], [end, to]] = [stops[next - 1], stops[next]]
  return lerp(from, to, smootherstep(second, start, end))
}

/** While a step is being read, its scene goes on by itself around that step. */
export function idleAt(place: number, now: number) {
  const swing = (1 - Math.cos(now * 0.8)) / 2
  const near = (step: number) => 1 - smootherstep(Math.abs(place - step), 0.1, 0.35)
  const turning = near(2) * lerp(-0.14, 0.26, smootherstep(swing, 0.15, 0.85))
  const sinking = place > 2.6 ? near(3) * 0.5 * smootherstep(swing, 0.1, 0.9) : 0
  return place + turning + sinking
}

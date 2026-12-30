import * as m from 'motion/react-m'
import { NinjaCharacter } from '../game/NinjaCharacter'

const stars = [
  [24, 30, 1.6], [58, 62, 1.1], [96, 22, 1.4], [236, 40, 1], [208, 18, 1.6],
  [40, 96, 1.2], [282, 88, 1.3], [200, 66, 1], [288, 20, 1.5], [12, 66, 1],
]

/** Tops of the pillars, from the first to the highest. */
const pillars = [126, 108, 88, 66]

/** The ninja on the answer pillars, on the way to Saturn. `end` keeps the highest pillar in a narrow frame. */
export function StarsPicture({ end = false }: { end?: boolean }) {
  return (
    <svg className="mini-stars" preserveAspectRatio={end ? 'xMaxYMax slice' : 'xMidYMax slice'} viewBox="0 0 300 168">
      <defs>
        <linearGradient id="mini-stars-sky" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="var(--indigo-ink)" />
          <stop offset="1" stopColor="#4b2f8f" />
        </linearGradient>
      </defs>
      <rect fill="url(#mini-stars-sky)" height="168" width="300" />
      {stars.map(([cx, cy, r]) => (
        <circle cx={cx} cy={cy} fill="#fbfaff" key={cx} r={r} />
      ))}
      <g transform="translate(-84 0) rotate(-18 238 38)">
        <circle cx="238" cy="38" fill="var(--silk-saffron)" r="19" />
        <path d="M220 32h36M219 41h38" stroke="#d98a12" strokeWidth="4" />
        <path
          d="M220 33c-10 3-15 7-13 11 3 6 24 6 40 2s25-13 21-17c-2-2-6-2-12-1"
          fill="none"
          stroke="#fbe3a6"
          strokeLinecap="round"
          strokeWidth="4"
        />
      </g>
      {pillars.map((top, index) => (
        <g key={top}>
          <rect fill="var(--silk-deep)" height={168 - top} width="50" x={38 + index * 58} y={top} />
          <rect
            fill={index === 3 ? 'var(--silk-saffron)' : '#35c4c0'}
            height="7"
            width="50"
            x={38 + index * 58}
            y={top}
          />
          <text x={63 + index * 58} y={top + 31}>{index + 1}</text>
        </g>
      ))}
      <m.g
        transition={{ duration: 1.5, ease: 'easeInOut' }}
        variants={{
          play: {
            x: [0, 29, 58, 58, 87, 116, 116, 145, 174],
            y: [0, -44, -18, -18, -64, -38, -38, -86, -60],
          },
          rest: { x: 0, y: 0 },
        }}
      >
        <svg height="66" width="52" x="37" y="64">
          <NinjaCharacter />
        </svg>
      </m.g>
    </svg>
  )
}

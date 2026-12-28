import type { ReactNode } from 'react'

/**
 * Small moving drawings for adjectives, on a 120 by 120 field.
 * Each one is complete when it stands still; `scenes.css` adds the movement.
 */
interface Scene {
  ground: 'indigo' | 'saffron' | 'turquoise' | 'pomegranate' | 'white'
  drawing: ReactNode
}

const star = 'M0-20 5.9-6.5 20-5 9.5 4.6 12.5 19 0 11.6-12.5 19-9.5 4.6-20-5-5.9-6.500Z'
const heart = 'M0 17C-23 1-19-17-8-17c4 0 7 2.5 8 6 1-3.5 4-6 8-6 11 0 15 18-8 34Z'
const fish = 'M-30 0C-18-19 8-19 20-3L32-13V13L20 3C8 19-18 19-30 0Z'
const paper = (
  <>
    <path className="s-white" d="M28 16h64v88H28z" />
    <path className="s-line s-line--raw" d="M38 32h44M38 44h44M38 90h44" />
  </>
)

export const scenes: Record<string, Scene> = {
  additional: {
    ground: 'turquoise',
    drawing: (
      <>
        <path className="s-white" d="M10 82h100v8H10zM20 90h7v30h-7zM93 90h7v30h-7z" />
        {[30, 58].map((x) => (
          <g key={x} transform={`translate(${x} 69)`}>
            <circle className="s-pomegranate" r="13" />
            <path className="s-line s-line--ink s-line--thin" d="M0-12q0-6 5-8" />
          </g>
        ))}
        <g className="s-stack">
          <g transform="translate(88 69)">
            <circle className="s-saffron" r="13" />
            <path className="s-line s-line--ink s-line--thin" d="M0-12q0-6 5-8" />
          </g>
        </g>
        <path className="s-line s-line--white s-line--thick" d="M88 14v24M76 26h24" />
      </>
    ),
  },
  aged: {
    ground: 'indigo',
    drawing: (
      <>
        <ellipse className="s-turquoise" cx="60" cy="104" rx="48" ry="8" />
        <path className="s-white" d="M22 70h76v34H22z" />
        <path className="s-pomegranate" d="M22 66h76v10q-6 10-12.700 0-6 10-12.700 0-6 10-12.600 0-6 10-12.700 0-6 10-12.700 0-6 10-12.600 0z" />
        <path className="s-line s-line--saffron s-line--thick" d="M70 34H54l-2 12q17-4 18 6-1 11-19 7" />
        <g transform="translate(62 28)">
          <path className="s-pomegranate s-beat" d="M0-18Q9-6 0 0-9-6 0-18Z" />
        </g>
      </>
    ),
  },
  alone: {
    ground: 'indigo',
    drawing: (
      <>
        <circle className="s-saffron" cx="92" cy="26" r="12" />
        <path className="s-white" d="M22 20h3v3h-3zM48 34h3v3h-3zM64 14h3v3h-3zM14 50h3v3h-3zM104 58h3v3h-3z" opacity=".7" />
        <path className="s-line s-line--raw" d="M-90 92h300" />
        <g className="s-nod">
          <path className="s-turquoise" d="M42 74a18 18 0 0 1 36-2q2 18-16 18H28q12-4 14-16Z" />
          <path className="s-saffron" d="m77 64 11 5-11 4Z" />
          <circle className="s-ink" cx="68" cy="66" r="3" />
        </g>
      </>
    ),
  },
  angry: {
    ground: 'saffron',
    drawing: (
      <>
        <g className="s-steam">
          <path className="s-line s-line--white" d="M20 50q-8-6-2-14t-2-14M100 50q8-6 2-14t2-14" />
        </g>
        <g className="s-shake">
          <circle className="s-pomegranate" cx="60" cy="66" r="36" />
          <path className="s-line s-line--ink" d="m38 50 16 9M82 50l-16 9M46 86q14-13 28 0" />
          <circle className="s-ink" cx="48" cy="65" r="4" />
          <circle className="s-ink" cx="72" cy="65" r="4" />
        </g>
      </>
    ),
  },
  artificial: {
    ground: 'saffron',
    drawing: (
      <>
        <path className="s-line s-line--turquoise s-line--thick" d="M56 50v36" />
        <g transform="translate(56 42)">
          <g className="s-turn">
            {[0, 60, 120, 180, 240, 300].map((angle) => (
              <circle className="s-pomegranate" cy="-17" key={angle} r="10" transform={`rotate(${angle})`} />
            ))}
          </g>
          <circle className="s-white" r="10" />
          <path className="s-line s-line--ink s-line--thin" d="m-4-4 8 8M4-4l-8 8" />
        </g>
        <path className="s-indigo" d="M34 82h44l-6 30H40Z" />
        <path className="s-line s-line--ink" d="M76 96h14" />
        <g transform="translate(98 96)">
          <g className="s-turn">
            <circle className="s-white" cy="-8" r="7" />
            <circle className="s-white" cy="8" r="7" />
          </g>
        </g>
      </>
    ),
  },
  attractive: {
    ground: 'turquoise',
    drawing: (
      <>
        <g transform="translate(60 88) scale(.88)">
          <g className="s-beat">
            {[-75, -50, -25, 0, 25, 50, 75].map((angle, index) => (
              <g key={angle} transform={`rotate(${angle})`}>
                <ellipse className={index % 2 ? 's-indigo' : 's-pomegranate'} cy="-42" rx="11" ry="28" />
                <circle className="s-saffron" cy="-54" r="7" />
                <circle className="s-ink" cy="-54" r="3" />
              </g>
            ))}
          </g>
        </g>
        <path className="s-white" d="M53 54a8 8 0 0 1 15 0v24q10 6 8 18-3 12-16 12T44 96q-1-12 9-18Z" />
        <path className="s-saffron" d="m57 58 7 0-3.500 8Z" />
        <circle className="s-ink" cx="57" cy="53" r="2" />
        <circle className="s-ink" cx="64" cy="53" r="2" />
      </>
    ),
  },
  average: {
    ground: 'white',
    drawing: (
      <>
        <path className="s-pomegranate" d="M14 82h24v24H14z" />
        <path className="s-turquoise" d="M48 60h24v46H48z" />
        <path className="s-saffron" d="M82 38h24v68H82z" />
        <path className="s-line s-line--indigo s-draw" d="M6 60h108" pathLength="1" />
      </>
    ),
  },
  basic: {
    ground: 'saffron',
    drawing: (
      <>
        <path className="s-indigo" d="M18 82h84v26H18z" />
        <path className="s-line s-line--white" d="M30 95h60" />
        <g className="s-stack">
          <path className="s-turquoise" d="M30 56h60v26H30z" />
        </g>
        <g className="s-stack" style={{ animationDelay: '360ms' }}>
          <path className="s-pomegranate" d="M60 20 94 56H26Z" />
        </g>
      </>
    ),
  },
  best: {
    ground: 'indigo',
    drawing: (
      <>
        <path className="s-turquoise" d="M14 78h30v42H14z" />
        <path className="s-pomegranate" d="M76 88h30v32H76z" />
        <path className="s-white" d="M44 60h32v60H44z" />
        <path className="s-line s-line--ink" d="m55 78 7-5v26" />
        <g transform="translate(60 36)">
          <path className="s-saffron s-hop" d={star} />
        </g>
      </>
    ),
  },
  big: {
    ground: 'turquoise',
    drawing: (
      <>
        <g transform="translate(62 50)">
          <g className="s-grow">
            <g transform="scale(1.55)">
              <path className="s-indigo" d={fish} />
              <path className="s-line s-line--saffron" d="M-4-12q7 12 0 24M6-9q5 9 0 18" />
              <circle className="s-white" cx="-17" cy="-3" r="3" />
            </g>
          </g>
        </g>
        <g transform="translate(30 100)">
          <g className="s-drift">
            <g transform="scale(.32)">
              <path className="s-saffron" d={fish} />
              <circle className="s-ink" cx="-16" cy="-3" r="4" />
            </g>
          </g>
        </g>
      </>
    ),
  },
  black: {
    ground: 'saffron',
    drawing: (
      <>
        <path className="s-line s-line--ink s-line--thick s-tail" d="M80 98q26 0 20-28" />
        <path className="s-ink" d="M36 104c-2-26 6-40 24-40s26 14 24 40Z" />
        <path className="s-ink" d="M34 24l14 9q12-4 24 0l14-9v30a26 22 0 0 1-52 0Z" />
        <g className="s-blink">
          <ellipse className="s-saffron" cx="49" cy="50" rx="5" ry="6" />
          <ellipse className="s-saffron" cx="71" cy="50" rx="5" ry="6" />
        </g>
      </>
    ),
  },
  boring: {
    ground: 'turquoise',
    drawing: (
      <>
        <g className="s-nod">
          <circle className="s-saffron" cx="60" cy="64" r="38" />
          <path className="s-line s-line--ink" d="M38 58h15M67 58h15" />
          <ellipse className="s-ink s-yawn" cx="60" cy="83" rx="9" ry="10" />
        </g>
      </>
    ),
  },
  bright: {
    ground: 'indigo',
    drawing: (
      <>
        <g transform="translate(60 60)">
          <g className="s-turn">
            {Array.from({ length: 12 }, (_, index) => (
              <path
                className={index % 2 ? 's-pomegranate' : 's-saffron'}
                d="M-6-30 0-54 6-30Z"
                key={index}
                transform={`rotate(${index * 30})`}
              />
            ))}
          </g>
          <circle className="s-saffron s-beat" r="25" />
        </g>
      </>
    ),
  },
  cold: {
    ground: 'indigo',
    drawing: (
      <>
        <g transform="translate(46 60)">
          <g className="s-turn">
            {[0, 60, 120].map((angle) => (
              <path
                className="s-line s-line--white"
                d="M0-36V36M-9-30 0-20 9-30M-9 30 0 20 9 30"
                key={angle}
                transform={`rotate(${angle})`}
              />
            ))}
          </g>
        </g>
        <path className="s-white" d="M90 22a8 8 0 0 1 16 0v52a14 14 0 1 1-16 0Z" />
        <path className="s-pomegranate s-fall" d="M95 58h6v24h-6z" />
        <circle className="s-pomegranate" cx="98" cy="86" r="9" />
      </>
    ),
  },
  correct: {
    ground: 'turquoise',
    drawing: (
      <>
        {paper}
        <path className="s-line s-line--turquoise s-line--thick s-draw" d="m42 66 13 14 25-34" pathLength="1" />
      </>
    ),
  },
  cute: {
    ground: 'turquoise',
    drawing: (
      <>
        <path className="s-line s-line--pomegranate" d="M50 98v10M70 98v10M44 108h10M64 108h10" />
        <g className="s-hop">
          <circle className="s-saffron" cx="60" cy="66" r="35" />
          <path className="s-line s-line--saffron" d="M60 32q-2-12-10-12M60 32q2-10 9-13" />
          <g className="s-blink">
            <circle className="s-ink" cx="46" cy="60" r="5" />
            <circle className="s-ink" cx="74" cy="60" r="5" />
          </g>
          <path className="s-pomegranate" d="m52 68 8-5 8 5-8 8Z" />
          <circle className="s-pomegranate" cx="37" cy="73" opacity=".45" r="5" />
          <circle className="s-pomegranate" cx="83" cy="73" opacity=".45" r="5" />
        </g>
      </>
    ),
  },
  delicious: {
    ground: 'pomegranate',
    drawing: (
      <>
        <g className="s-steam">
          <path className="s-line s-line--white" d="M42 46q-7-7 0-15t0-15M60 42q-7-7 0-15t0-15M78 46q-7-7 0-15t0-15" />
        </g>
        <path className="s-saffron" d="M28 68q8-20 32-20t32 20Z" />
        <path className="s-line s-line--pomegranate" d="m46 60 6-3M62 56l6 3M74 63l5-1" />
        <path className="s-white" d="M18 68h84q-2 30-30 36H48Q20 98 18 68Z" />
        <path className="s-line s-line--indigo" d="m30 78 8 10 8-10 8 10 8-10 8 10 8-10 8 10 5-7" />
      </>
    ),
  },
  difficult: {
    ground: 'saffron',
    drawing: (
      <>
        <path className="s-turquoise" d="M-90 167.5 210-17.5V160H-90Z" />
        <g className="s-climb">
          <circle className="s-indigo" cx="62" cy="54" r="19" />
          <circle className="s-white" cx="56" cy="48" opacity=".5" r="5" />
          <circle className="s-white" cx="69" cy="60" opacity=".5" r="3.5" />
        </g>
      </>
    ),
  },
  dirty: {
    ground: 'turquoise',
    drawing: (
      <>
        <path className="s-white" d="M42 18q18 14 36 0l28 18-12 20-10-5v53H36V51l-10 5-12-20Z" />
        <path className="s-mud s-splat" d="M52 52q8-9 15-1 11-1 7 9 5 9-6 9-8 9-14 0-12 0-7-9-3-7 5-8Z" />
        <path className="s-mud s-splat s-splat--2" d="M68 82q9-2 8 6 1 8-8 6-8 0-6-7 1-5 6-5Z" />
        <circle className="s-mud s-splat s-splat--3" cx="46" cy="88" r="5" />
      </>
    ),
  },
  dry: {
    ground: 'saffron',
    drawing: (
      <>
        <path className="s-mud" d="M-90 76h300v70H-90Z" />
        <path className="s-line s-line--ink" d="M20 76l9 16-13 10 6 18M58 76l-6 14 14 12-4 18M29 92l23-2M66 102l24-8 10 26M98 76l-8 18" />
        <g transform="translate(60 42)">
          <path className="s-turquoise s-vanish" d="M0-28Q20-2 20 10a20 20 0 0 1-40 0Q-20-2 0-28Z" />
        </g>
      </>
    ),
  },
  excellent: {
    ground: 'indigo',
    drawing: (
      <>
        {paper}
        <path
          className="s-line s-line--pomegranate s-line--thick s-draw"
          d="M74 42H50l-3 20q23-8 27 8-1 18-28 12"
          pathLength="1"
        />
        <g transform="translate(92 28) scale(.8)">
          <path className="s-saffron s-beat" d={star} />
        </g>
      </>
    ),
  },
  exciting: {
    ground: 'indigo',
    drawing: (
      <>
        <path className="s-line s-line--raw" d="M20 104V70M100 104V70M60 104V92" />
        <path
          className="s-line s-line--turquoise"
          d="M-90 58h78C16 58 22 92 58 92a30 30 0 1 0-26-30C32 92 90 92 132 52q30-28 80-28"
        />
        <g className="s-ride">
          <path className="s-pomegranate" d="M-12-14h24V0h-24z" />
          <circle className="s-saffron" cx="-5" cy="-16" r="4" />
          <circle className="s-saffron" cx="6" cy="-16" r="4" />
        </g>
      </>
    ),
  },
  expensive: {
    ground: 'turquoise',
    drawing: (
      <>
        {[0, 1, 2].flatMap((column) =>
          Array.from({ length: column * 2 + 2 }, (_, row) => (
            <g className="s-stack" key={`${column}-${row}`} style={{ animationDelay: `${(column * 2 + row) * 120}ms` }}>
              <rect className="s-saffron" height="11" rx="4" width="28" x={14 + column * 32} y={94 - row * 13} />
              <path className="s-line s-line--ink s-line--thin" d={`M${20 + column * 32} ${99.5 - row * 13}h16`} />
            </g>
          )),
        )}
      </>
    ),
  },
  fair: {
    ground: 'pomegranate',
    drawing: (
      <>
        <path className="s-white" d="M57 30h6v66h-6zM40 96h40v8H40z" />
        <g className="s-balance">
          <path className="s-line s-line--saffron" d="M22 36h76" />
          <path className="s-line s-line--white s-line--thin" d="M22 36 10 66h24ZM98 36 86 66h24Z" />
          <path className="s-saffron" d="M6 66h32a16 14 0 0 1-32 0ZM82 66h32a16 14 0 0 1-32 0Z" />
        </g>
        <circle className="s-white" cx="60" cy="30" r="6" />
      </>
    ),
  },
  false: {
    ground: 'saffron',
    drawing: (
      <>
        {paper}
        <path
          className="s-line s-line--pomegranate s-line--thick s-draw"
          d="M44 48 76 80M76 48 44 80"
          pathLength="1"
        />
      </>
    ),
  },
  famous: {
    ground: 'indigo',
    drawing: (
      <>
        <path className="s-white s-light" d="M0 0h14l66 104H40Z" opacity=".22" />
        <path className="s-white s-light s-light--2" d="M120 0h-14L40 104h40Z" opacity=".22" />
        <ellipse className="s-turquoise" cx="60" cy="102" rx="38" ry="9" />
        <g transform="translate(60 66) scale(1.6)">
          <path className="s-saffron s-beat" d={star} />
        </g>
      </>
    ),
  },
  fast: {
    ground: 'saffron',
    drawing: (
      <>
        <path className="s-indigo" d="M-90 92h300v60H-90z" />
        <path className="s-line s-line--white s-dash" d="M-90 106h360" strokeDasharray="22 18" />
        <path className="s-line s-line--pomegranate s-rush" d="M2 48h22M-6 62h20M4 76h16" />
        <g className="s-rattle">
          <path className="s-pomegranate" d="M28 84V68q2-6 12-7l12-15h24l14 15q18 1 20 12v11Z" />
          <path className="s-white" d="m57 50-8 11h16V50ZM69 50v11h15L74 50Z" />
          <circle className="s-ink" cx="46" cy="85" r="10" />
          <circle className="s-ink" cx="90" cy="85" r="10" />
          <circle className="s-white" cx="46" cy="85" r="4" />
          <circle className="s-white" cx="90" cy="85" r="4" />
        </g>
      </>
    ),
  },
  favourite: {
    ground: 'white',
    drawing: (
      <>
        {[[24, 30], [96, 30], [24, 94], [96, 94]].map(([x, y]) => (
          <path className="s-raw" d={heart} key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(.75)`} />
        ))}
        <g transform="translate(60 62) scale(1.7)">
          <path className="s-pomegranate s-beat" d={heart} />
        </g>
      </>
    ),
  },
  peaceful: {
    ground: 'indigo',
    drawing: (
      <>
        <circle className="s-saffron" cx="86" cy="30" r="15" />
        <path className="s-turquoise" d="M-90 84h300v70H-90z" />
        <g className="s-rock">
          <path className="s-white" d="M56 28v44H30ZM61 38v34h20Z" />
          <path className="s-pomegranate" d="M26 77h62l-11 15H37Z" />
        </g>
        <g className="s-wave">
          <path className="s-line s-line--white" d="M-100 98q10-7 20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0" />
          <path className="s-line s-line--white" d="M-90 110q10-7 20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0t20 0" opacity=".5" />
        </g>
      </>
    ),
  },
}

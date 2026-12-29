import * as m from 'motion/react-m'
import { StarsPicture } from './StarsPicture'

/** Small pictures of the games. Each one plays its game when its card is pointed at. */
const spring = { damping: 16, stiffness: 220, type: 'spring' } as const

const letterRows = ['TBOOK', 'RAEMI', 'EDOGS', 'ELNPU']

/** "wrdo" becomes "word". One place is a tile and its gap. */
const place = 54
const mixed = [
  { letter: 'w', x: 0, y: 0 },
  { letter: 'r', x: place, y: 16 },
  { letter: 'd', x: place, y: -14 },
  { letter: 'o', x: -2 * place, y: 8 },
]

export const miniGames = [
  {
    key: 'pairs',
    picture: (
      <span className="mini-pairs">
        <m.b
          transition={{ delay: 0.35, duration: 0.4 }}
          variants={{ play: { scale: [1, 1.12, 1] }, rest: { scale: 1 } }}
        >
          book
        </m.b>
        <m.span
          className="mini-pairs__turn"
          transition={spring}
          variants={{ play: { rotateY: 180 }, rest: { rotateY: 0 } }}
        >
          <i />
          <b>kitob</b>
        </m.span>
        <i />
      </span>
    ),
  },
  {
    key: 'letters',
    picture: (
      <span className="mini-letters">
        {mixed.map(({ letter, x, y }, index) => (
          <m.b
            key={letter}
            transition={{ ...spring, delay: index * 0.05 }}
            variants={{ play: { x, y: 0 }, rest: { x: 0, y } }}
          >
            {letter}
          </m.b>
        ))}
      </span>
    ),
  },
  {
    key: 'search',
    picture: (
      <span className="mini-search">
        {letterRows.flatMap((letters, row) =>
          [...letters].map((letter, column) => {
            const isLit = row === 0 && column > 0
            return isLit ? (
              <m.b
                key={`${row}-${column}`}
                transition={{ delay: column * 0.09, duration: 0.2 }}
                variants={{
                  play: { backgroundColor: '#f7b21b', color: '#15143a', scale: [1, 1.25, 1] },
                  rest: { backgroundColor: 'rgba(247, 178, 27, 0)', color: '#d5e6ea', scale: 1 },
                }}
              >
                {letter}
              </m.b>
            ) : (
              <b className={column === 0 ? 'is-found' : undefined} key={`${row}-${column}`}>
                {letter}
              </b>
            )
          }),
        )}
      </span>
    ),
  },
  {
    key: 'stars',
    picture: <StarsPicture />,
  },
  {
    key: 'listening',
    picture: (
      <span className="mini-listening">
        {[0.35, 0.7, 1, 0.55, 0.85, 0.45, 0.25].map((height, index) => (
          <m.i
            key={index}
            style={{ height: `${height * 100}%` }}
            transition={{ delay: index * 0.06, duration: 0.7 }}
            variants={{ play: { scaleY: [1, 1 / height - 0.5, 0.6, 1] }, rest: { scaleY: 1 } }}
          />
        ))}
      </span>
    ),
  },
] as const

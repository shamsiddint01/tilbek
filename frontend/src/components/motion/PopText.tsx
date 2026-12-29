import * as m from 'motion/react-m'
import './motion.css'

interface PopTextProps {
  text: string
  by?: 'letter' | 'word'
  delay?: number
}

/** Letters that join their neighbours: apart they would be other shapes. */
const joined = /[\p{Script=Arabic}\p{Script=Devanagari}]/u

/** Words with the space after them. Chinese has no spaces: a line may end after any sign. */
const wordPattern = /\p{Script=Han}\p{P}*\s*|[^\s\p{Script=Han}]+\s*/gu

/** Text that arrives letter by letter or word by word. Screen readers get it whole. */
export function PopText({ by = 'letter', delay = 0, text }: PopTextProps) {
  const words = text.match(wordPattern) ?? []
  const step = by === 'word' ? 0.07 : Math.min(0.045, 0.4 / text.length)
  let order = 0
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="pop-text" dir="auto" key={text}>
        {words.map((piece, index) => {
          const word = piece.trimEnd()
          return (
          <span key={index}>
            {(by === 'word' || joined.test(word) ? [word] : [...word]).map((part, place) => (
              <m.span
                animate={{ opacity: 1, rotate: 0, y: 0 }}
                initial={{ opacity: 0, rotate: by === 'word' ? 5 : 14, y: '0.45em' }}
                key={place}
                transition={{ damping: 14, delay: delay + step * order++, stiffness: 260, type: 'spring' }}
              >
                {part}
              </m.span>
            ))}
            {piece !== word && ' '}
          </span>
          )
        })}
      </span>
    </>
  )
}

import * as m from 'motion/react-m'

const tones = ['indigo', 'saffron', 'turquoise', 'pomegranate']

/** A player's colour and how far they have come. */
export function ScoreBar({ share, tone }: { share: number; tone: number }) {
  return (
    <span aria-hidden="true" className="score-bar">
      <m.span
        animate={{ scaleX: Math.min(1, Math.max(0, share)) }}
        className={`score-bar__${tones[tone % tones.length]}`}
        initial={{ scaleX: 0 }}
        transition={{ damping: 17, stiffness: 70, type: 'spring' }}
      />
    </span>
  )
}

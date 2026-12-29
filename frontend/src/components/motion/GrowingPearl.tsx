import * as m from 'motion/react-m'
import pearlDark from '../../assets/pearl/pearl-dark.webp'
import pearlLight from '../../assets/pearl/pearl-light.webp'
import { useTheme } from '../../theme/theme'
import { Tilt } from './Tilt'

/** A pearl that fills its ring as `share` goes from 0 to 1. */
export function GrowingPearl({ share }: { share: number }) {
  const isDark = useTheme() === 'dark'
  // The surface of the pearl shows the share, so half of the words is half of the ring.
  const size = 0.26 + 0.74 * Math.sqrt(Math.min(Math.max(share, 0), 1))
  return (
    <div aria-hidden="true" className="growing-pearl">
      <Tilt>
        <m.img
          alt=""
          height="640"
          initial={{ scale: 0.1 }}
          src={isDark ? pearlDark : pearlLight}
          transition={{ damping: 13, stiffness: 70, type: 'spring' }}
          viewport={{ once: true }}
          whileInView={{ scale: size }}
          width="640"
        />
      </Tilt>
    </div>
  )
}

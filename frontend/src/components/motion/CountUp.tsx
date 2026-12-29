import { animate, useReducedMotion } from 'motion/react'
import { useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { intlLocale } from '../../i18n/locales'

/** A number that counts to its value, and from the old value to a new one. */
export function CountUp({ value }: { value: number }) {
  const { i18n } = useTranslation()
  const locale = intlLocale(i18n.resolvedLanguage)
  const isStill = useReducedMotion()
  const element = useRef<HTMLSpanElement>(null)
  const shown = useRef(0)

  useLayoutEffect(() => {
    const show = (next: number) => {
      shown.current = next
      if (element.current) element.current.textContent = Math.round(next).toLocaleString(locale)
    }
    if (isStill) {
      show(value)
      return
    }
    show(shown.current)
    const counting = animate(shown.current, value, { duration: 0.9, ease: [0.2, 0.7, 0.2, 1], onUpdate: show })
    return () => counting.stop()
  }, [isStill, locale, value])

  return <span ref={element}>{value.toLocaleString(locale)}</span>
}

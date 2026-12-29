import { CheckCircle2, Info, TriangleAlert, X } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { useCallback, useMemo, useRef, useState } from 'react'
import type { PropsWithChildren } from 'react'
import { useTranslation } from 'react-i18next'
import { ToastContext } from './toast-context'
import type { ToastApi } from './toast-context'

type ToastTone = 'success' | 'error' | 'info'

interface ToastItem {
  id: number
  tone: ToastTone
  message: string
}

const icons = { success: CheckCircle2, error: TriangleAlert, info: Info }

export function ToastProvider({ children }: PropsWithChildren) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const nextId = useRef(1)
  const { t } = useTranslation()

  const dismiss = useCallback((id: number) => {
    setToasts((items) => items.filter((item) => item.id !== id))
  }, [])

  const push = useCallback(
    (tone: ToastTone, message: string) => {
      const id = nextId.current++
      setToasts((items) => [...items.slice(-3), { id, tone, message }])
      window.setTimeout(() => dismiss(id), tone === 'error' ? 7000 : 4500)
    },
    [dismiss],
  )

  const api = useMemo<ToastApi>(
    () => ({
      success: (message) => push('success', message),
      error: (message) => push('error', message),
      info: (message) => push('info', message),
    }),
    [push],
  )

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div aria-live="polite" className="toast-region" role="region" aria-label={t('common.notifications')}>
        <AnimatePresence initial={false} mode="popLayout">
          {toasts.map((toast) => {
            const Icon = icons[toast.tone]
            return (
              <m.div
                animate={{ opacity: 1, scale: 1, y: 0 }}
                className={`toast toast--${toast.tone}`}
                exit={{ opacity: 0, scale: 0.92, transition: { duration: 0.16 } }}
                initial={{ opacity: 0, scale: 0.92, y: 24 }}
                key={toast.id}
                layout="position"
                role={toast.tone === 'error' ? 'alert' : 'status'}
                transition={{ damping: 28, stiffness: 380, type: 'spring' }}
              >
                <Icon aria-hidden="true" size={18} />
                <p>{toast.message}</p>
                <button
                  aria-label={t('common.close')}
                  className="toast__close"
                  onClick={() => dismiss(toast.id)}
                  type="button"
                >
                  <X aria-hidden="true" size={15} />
                </button>
              </m.div>
            )
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

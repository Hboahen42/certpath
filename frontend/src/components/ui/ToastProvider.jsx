import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, X } from 'lucide-react'
import { ToastContext } from '../../features/notifications/toastContext'

const TOAST_DURATION_MS = 8000

/**
 * Shows one toast at a time at the bottom of the screen (above the phone tab bar). The live region is always in the
 * page, so screen readers announce a new toast politely without moving focus. Closes after 8 s or with its X button;
 * its optional action is a link (e.g. "View" -> /certifications).
 */
export default function ToastProvider({ children }) {
  const [toast, setToast] = useState(null)

  const showToast = useCallback(({ message, detail = null, action = null }) => {
    setToast({ id: Date.now(), message, detail, action })
  }, [])
  const dismiss = useCallback(() => setToast(null), [])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(dismiss, TOAST_DURATION_MS)
    return () => clearTimeout(timer)
  }, [toast, dismiss])

  const value = useMemo(() => ({ showToast }), [showToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 md:bottom-6"
      >
        {toast && (
          <div
            key={toast.id}
            className="pointer-events-auto flex w-full max-w-md animate-pop-in items-start gap-3 rounded-card border border-line bg-elevated p-3.5 shadow-lg"
          >
            <CheckCircle2 size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-success" />
            <div className="min-w-0 flex-1">
              <p className="text-body font-semibold text-ink">{toast.message}</p>
              {toast.detail && <p className="mt-0.5 text-footnote text-ink-muted">{toast.detail}</p>}
            </div>
            {toast.action && (
              <Link
                to={toast.action.to}
                onClick={dismiss}
                className="pressable shrink-0 rounded-full bg-accent-soft px-3.5 py-1.5 text-footnote font-semibold text-accent hover:brightness-95"
              >
                {toast.action.label}
              </Link>
            )}
            <button type="button" onClick={dismiss} aria-label="Dismiss notification" className="-m-1 shrink-0 rounded-full p-1.5 text-ink-muted hover:bg-fill">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}

import { createContext, useContext } from 'react'

/*
 * App-wide toasts (components/ui/ToastProvider.jsx renders them).
 *   showToast({ message, detail?, action?: { label, to } })  shows one toast (a newer one replaces it)
 * Outside a provider, showToast does nothing, so components work in isolation.
 */
export const ToastContext = createContext({ showToast: () => {} })

export function useToast() {
  return useContext(ToastContext)
}

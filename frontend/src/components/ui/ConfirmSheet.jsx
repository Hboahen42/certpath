import { useId } from 'react'
import Sheet from './Sheet'

/**
 * Confirmation for destructive actions (action-sheet style). Focus starts on Cancel, so pressing
 * Enter by accident never confirms. Escape, a backdrop tap or Cancel all call onCancel.
 */
export default function ConfirmSheet({
  isOpen,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}) {
  const titleId = useId()
  const messageId = useId()

  return (
    <Sheet isOpen={isOpen} onClose={onCancel} labelledBy={titleId} describedBy={message ? messageId : undefined}>
      <h2 id={titleId} className="text-headline text-ink">{title}</h2>
      {message && <p id={messageId} className="mt-1.5 text-body text-ink-muted">{message}</p>}

      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row">
        <button type="button" onClick={onCancel} className="app-button-secondary flex-1" data-autofocus>
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="pressable inline-flex flex-1 items-center justify-center rounded-full bg-danger-fill px-4 py-2.5 text-sm font-semibold text-on-tint hover:bg-danger-fill/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-danger"
        >
          {confirmLabel}
        </button>
      </div>
    </Sheet>
  )
}

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

/*
 * Shared modal: a bottom sheet on phones, a centered dialog from the md breakpoint up.
 *
 *   isOpen       Controls visibility. The sheet stays mounted until its exit animation ends.
 *   onClose      Called for Escape, a backdrop click, or a drag-down on the grabber (mobile).
 *   labelledBy   id of the heading that names the dialog.
 *   describedBy  Optional id of text that describes it.
 *   scrollContent  true (default): the whole sheet scrolls. false: the sheet is a flex column that never scrolls
 *                itself, so a child can keep a fixed header (e.g. a search box) above its own scroll area
 *                (that child needs `min-h-0 flex-1` and its own overflow-y-auto).
 *
 * Accessibility: role="dialog" + aria-modal; the app root is made `inert` while any sheet is open,
 * Tab is kept inside the sheet, and focus returns to whatever had it before opening. Initial focus
 * goes to the first element marked `data-autofocus`, else the first focusable element.
 * Sheets render into document.body, so one can open on top of another (e.g. a confirmation).
 */

const DRAG_DISMISS_PX = 80
// Exit animations run 160–260 ms; this only matters if `animationend` never fires.
const EXIT_FALLBACK_MS = 400

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

const getFocusable = (container) => [...container.querySelectorAll(FOCUSABLE)]
  .filter(element => element.getClientRects().length > 0)

// Body scroll lock + inert app root, counted so nested sheets don't unlock too early.
let openSheetCount = 0

function lockPage() {
  openSheetCount += 1
  if (openSheetCount > 1) return
  document.body.style.overflow = 'hidden'
  document.getElementById('root')?.setAttribute('inert', '')
}

function unlockPage() {
  openSheetCount = Math.max(0, openSheetCount - 1)
  if (openSheetCount > 0) return
  document.body.style.overflow = ''
  document.getElementById('root')?.removeAttribute('inert')
}

export default function Sheet({ isOpen, onClose, labelledBy, describedBy, scrollContent = true, children }) {
  const [isRendered, setIsRendered] = useState(isOpen)
  const [isClosing, setIsClosing] = useState(false)
  const [dragOffset, setDragOffset] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const panelRef = useRef(null)
  const dragStartRef = useRef(null)
  const backdropPressRef = useRef(false)

  // Derive the open/closing phase from `isOpen` during render (no extra effect pass).
  if (isOpen && (!isRendered || isClosing)) {
    setIsRendered(true)
    setIsClosing(false)
    setDragOffset(0)
  } else if (!isOpen && isRendered && !isClosing) {
    setIsClosing(true)
  }

  const finishClosing = () => {
    setIsRendered(false)
    setIsClosing(false)
    setDragOffset(0)
  }

  // Lock the page, move focus in, and restore focus on the way out.
  useLayoutEffect(() => {
    if (!isRendered) return undefined
    const panel = panelRef.current
    const returnTo = document.activeElement

    lockPage()
    const target = panel.querySelector('[data-autofocus]') ?? getFocusable(panel)[0] ?? panel
    target.focus({ preventScroll: true })

    return () => {
      unlockPage()
      if (returnTo instanceof HTMLElement && returnTo.isConnected && !returnTo.closest('[aria-hidden="true"], [inert]')) {
        returnTo.focus({ preventScroll: true })
      }
    }
  }, [isRendered])

  // Unmount after the exit animation even if `animationend` is missed.
  useEffect(() => {
    if (!isClosing) return undefined
    const timeoutId = setTimeout(() => {
      setIsRendered(false)
      setIsClosing(false)
      setDragOffset(0)
    }, EXIT_FALLBACK_MS)
    return () => clearTimeout(timeoutId)
  }, [isClosing])

  if (!isRendered) return null

  const handleKeyDown = (event) => {
    const panel = panelRef.current
    // Events from a nested sheet bubble here through the React tree; let that sheet handle them.
    if (!panel || !panel.contains(event.target) || isClosing) return

    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
      return
    }

    if (event.key === 'Tab') {
      const focusable = getFocusable(panel)
      if (focusable.length === 0) {
        event.preventDefault()
        return
      }
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
  }

  const handleAnimationEnd = (event) => {
    if (isClosing && event.target === event.currentTarget) finishClosing()
  }

  // Drag-down to dismiss, from the grabber only (so it never fights with scrolling or inputs).
  const handlePointerDown = (event) => {
    dragStartRef.current = event.clientY
    event.currentTarget.setPointerCapture(event.pointerId)
    setIsDragging(true)
  }

  const handlePointerMove = (event) => {
    if (dragStartRef.current === null) return
    setDragOffset(Math.max(0, event.clientY - dragStartRef.current))
  }

  const handlePointerEnd = (event) => {
    if (dragStartRef.current === null) return
    const distance = Math.max(0, event.clientY - dragStartRef.current)
    dragStartRef.current = null
    setIsDragging(false)
    // On dismiss, keep the offset so the exit animation continues from where the finger let go.
    if (distance > DRAG_DISMISS_PX) onClose()
    else setDragOffset(0)
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-4"
      onKeyDown={handleKeyDown}
    >
      <div
        aria-hidden="true"
        className={`absolute inset-0 bg-black/30 backdrop-blur-sm dark:bg-black/60 ${isClosing ? 'animate-fade-out' : 'animate-fade-in'}`}
        onPointerDown={(event) => { backdropPressRef.current = event.target === event.currentTarget }}
        onClick={(event) => {
          // Only a press that started on the backdrop closes (not a text selection dragged out of the sheet).
          if (backdropPressRef.current && event.target === event.currentTarget && !isClosing) onClose()
          backdropPressRef.current = false
        }}
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
        tabIndex={-1}
        onAnimationEnd={handleAnimationEnd}
        className={`app-dialog relative pb-[calc(1.25rem+env(safe-area-inset-bottom))] outline-none sm:pb-6 ${
          scrollContent ? '' : 'flex flex-col overflow-hidden'
        } ${
          isClosing ? 'animate-sheet-down md:animate-pop-out' : 'animate-sheet-up md:animate-pop-in'
        }`}
        style={{
          translate: `0 ${dragOffset}px`,
          transition: isDragging ? 'none' : 'translate 200ms ease-out',
        }}
      >
        <div
          aria-hidden="true"
          // Sticky offsets are measured from the panel's padding edge, so cancel the padding (p-5 / sm:p-6).
          className="sticky -top-5 z-10 -mx-5 -mt-5 mb-1 flex cursor-grab touch-none justify-center bg-elevated px-5 pb-3 pt-2.5 active:cursor-grabbing sm:-top-6 sm:-mx-6 sm:-mt-6 sm:px-6 md:hidden"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          data-testid="sheet-grabber"
        >
          <span className="h-1.5 w-10 rounded-full bg-line-strong" />
        </div>
        {children}
      </div>
    </div>,
    document.body
  )
}

import { useEffect } from 'react'

export const DRAG_THRESHOLD = 5

/** A press becomes a drag once the pointer has moved this far; anything less is still a click. */
export function exceedsDragThreshold(dx, dy, threshold = DRAG_THRESHOLD) {
  return Math.hypot(dx, dy) >= threshold
}

/**
 * Click-and-drag panning for a scroll container with the mouse (touch and pen already scroll natively).
 * The content follows the mouse in both directions and stays where it is released (no snapping).
 * The click that ends a drag is swallowed, so releasing over a button doesn't press it.
 * While dragging, the element has a `data-dragging` attribute (for the grabbing cursor).
 */
export function useDragToScroll(ref) {
  useEffect(() => {
    const element = ref.current
    if (!element) return undefined
    let drag = null

    const swallowClick = (event) => {
      event.stopPropagation()
      event.preventDefault()
    }

    const handlePointerDown = (event) => {
      if (event.pointerType !== 'mouse' || event.button !== 0) return
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
      drag = { id: event.pointerId, startX: event.clientX, startY: event.clientY, lastX: event.clientX, lastY: event.clientY, carryX: 0, carryY: 0, active: false }
    }

    const handlePointerMove = (event) => {
      if (!drag || event.pointerId !== drag.id) return
      // The button was released where this element never heard about it (outside the window, or an
      // alert or window switch mid-drag): end the drag instead of scrolling with a free-moving mouse.
      if ((event.buttons & 1) === 0) {
        endDrag(event, { cancelled: true })
        return
      }
      if (!drag.active) {
        if (!exceedsDragThreshold(event.clientX - drag.startX, event.clientY - drag.startY)) return
        drag.active = true
        element.dataset.dragging = ''
        element.setPointerCapture(event.pointerId)
        window.getSelection()?.removeAllRanges()
      }
      // Move by the change since the last event rather than from the start, so days added at the
      // edges while dragging (which shifts scrollLeft) don't make the view jump. Browsers round scroll
      // positions to whole pixels; the remainder is carried to the next move so the content keeps up
      // exactly with the mouse (dropped at the scroll edges, where nothing moves anyway).
      const wantedLeft = element.scrollLeft - (event.clientX - drag.lastX) + drag.carryX
      const wantedTop = element.scrollTop - (event.clientY - drag.lastY) + drag.carryY
      element.scrollLeft = wantedLeft
      element.scrollTop = wantedTop
      drag.carryX = Math.abs(wantedLeft - element.scrollLeft) < 1 ? wantedLeft - element.scrollLeft : 0
      drag.carryY = Math.abs(wantedTop - element.scrollTop) < 1 ? wantedTop - element.scrollTop : 0
      drag.lastX = event.clientX
      drag.lastY = event.clientY
    }

    const endDrag = (event, { cancelled = false } = {}) => {
      if (!drag || event.pointerId !== drag.id) return
      const { active } = drag
      drag = null
      if (!active) return
      delete element.dataset.dragging
      if (!cancelled) {
        window.addEventListener('click', swallowClick, { capture: true, once: true })
        setTimeout(() => window.removeEventListener('click', swallowClick, { capture: true }), 0)
      }
    }
    const handlePointerUp = event => endDrag(event)
    const handlePointerCancel = event => endDrag(event, { cancelled: true })
    const handleLostPointerCapture = event => endDrag(event, { cancelled: true })

    element.addEventListener('pointerdown', handlePointerDown)
    element.addEventListener('pointermove', handlePointerMove)
    element.addEventListener('pointerup', handlePointerUp)
    element.addEventListener('pointercancel', handlePointerCancel)
    element.addEventListener('lostpointercapture', handleLostPointerCapture)
    return () => {
      element.removeEventListener('pointerdown', handlePointerDown)
      element.removeEventListener('pointermove', handlePointerMove)
      element.removeEventListener('pointerup', handlePointerUp)
      element.removeEventListener('pointercancel', handlePointerCancel)
      element.removeEventListener('lostpointercapture', handleLostPointerCapture)
      window.removeEventListener('click', swallowClick, { capture: true })
    }
  }, [ref])
}

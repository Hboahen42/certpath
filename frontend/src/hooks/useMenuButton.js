import { useEffect, useLayoutEffect, useRef, useState } from 'react'

const MENU_GAP = 8 // space kept between the menu and the bottom of the visible area
const MENU_MIN_HEIGHT = 96

// Moves focus without scrolling the page; only the menu itself scrolls to show the item.
function focusInMenu(element) {
  if (!element) return
  element.focus({ preventScroll: true })
  const menu = element.closest('[role="menu"]')
  if (!menu) return
  if (element.offsetTop < menu.scrollTop) menu.scrollTop = element.offsetTop
  else if (element.offsetTop + element.offsetHeight > menu.scrollTop + menu.clientHeight) {
    menu.scrollTop = element.offsetTop + element.offsetHeight - menu.clientHeight
  }
}

/**
 * Keyboard and focus behaviour for a WAI-ARIA menu button (shared by the semester and profile menus).
 *   itemCount     Number of items in the menu.
 *   initialIndex  Item to focus when the menu opens (e.g. the selected semester).
 *
 * Opens with click or ArrowDown/ArrowUp on the trigger; Arrow keys (wrapping), Home and End move between
 * items; Escape closes and returns focus to the trigger; Tab or a press outside closes it.
 * With ref={menuRef} on the menu, its height is capped to the space below the trigger inside <main>
 * (above the phone tab bar) and it scrolls on its own, so a long list never runs off screen.
 * Destructure the result (the React Compiler lint treats a whole object holding refs as a ref). Wire up:
 * ref={containerRef} on the wrapper, ref={triggerRef} + onClick={toggle} + onKeyDown={handleTriggerKeyDown}
 * on the trigger, ref={menuRef} + onKeyDown={handleMenuKeyDown} on the menu, and on each item
 * ref={element => registerItem(i, element)} + tabIndex={-1}.
 */
export function useMenuButton(itemCount, initialIndex = 0) {
  const [isOpen, setIsOpen] = useState(false)
  const containerRef = useRef(null)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)
  const itemRefs = useRef([])

  const focusItem = (index) => focusInMenu(itemRefs.current[(index + itemCount) % itemCount])

  const close = ({ returnFocus = true } = {}) => {
    setIsOpen(false)
    if (returnFocus) triggerRef.current?.focus()
  }

  // Before paint (and before the focus effect below), so the menu never shows at full height first.
  useLayoutEffect(() => {
    if (!isOpen) return undefined
    const fit = () => {
      const menu = menuRef.current
      const trigger = triggerRef.current
      if (!menu || !trigger) return
      const visibleBottom = Math.min(trigger.closest('main')?.getBoundingClientRect().bottom ?? Infinity, window.innerHeight)
      const menuTop = trigger.getBoundingClientRect().bottom + (parseFloat(getComputedStyle(menu).marginTop) || 0)
      menu.style.maxHeight = `${Math.max(MENU_MIN_HEIGHT, Math.floor(visibleBottom - menuTop - MENU_GAP))}px`
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [isOpen])

  useEffect(() => {
    if (isOpen) focusInMenu(itemRefs.current[Math.min(Math.max(0, initialIndex), itemCount - 1)])
  }, [isOpen, initialIndex, itemCount])

  useEffect(() => {
    if (!isOpen) return undefined
    const handlePointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [isOpen])

  const handleTriggerKeyDown = (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setIsOpen(true)
    }
  }

  const handleMenuKeyDown = (event) => {
    const index = itemRefs.current.indexOf(document.activeElement)
    const moves = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: itemCount - 1 }

    if (event.key in moves) {
      event.preventDefault()
      focusItem(moves[event.key])
    } else if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      close()
    } else if (event.key === 'Tab') {
      close({ returnFocus: false })
    }
  }

  return {
    isOpen,
    toggle: () => setIsOpen(open => !open),
    close,
    containerRef,
    triggerRef,
    menuRef,
    // Call only from a ref callback, never during render.
    registerItem: (index, element) => { itemRefs.current[index] = element },
    handleTriggerKeyDown,
    handleMenuKeyDown,
  }
}

import { afterEach, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import ConfirmSheet from '../../../src/components/ui/ConfirmSheet'

// ConfirmSheet is built on Sheet, so these tests also cover Sheet's dialog behaviour (focus, Escape,
// backdrop, focus trap, restoring focus, the inert app root).

afterEach(() => {
  jest.restoreAllMocks()
  document.getElementById('root')?.remove()
})

function renderConfirm(props = {}) {
  const handlers = {
    onConfirm: jest.fn(),
    onCancel: jest.fn(),
    ...Object.fromEntries(Object.entries(props).filter(([key]) => key.startsWith('on'))),
  }
  const user = userEvent.setup()
  render(
    <ConfirmSheet
      isOpen
      title="Delete Spring 2027?"
      message="Spring 2027 and its 2 planned classes will be deleted. This can't be undone."
      confirmLabel="Delete"
      {...props}
      {...handlers}
    />
  )
  return { user, ...handlers }
}

// Mirrors how pages use it: a button opens the sheet; Cancel/Confirm close it again.
function Harness({ onConfirm }) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)}>Remove class</button>
      <ConfirmSheet
        isOpen={isOpen}
        title="Remove CS 155?"
        confirmLabel="Remove"
        onConfirm={() => { onConfirm(); setIsOpen(false) }}
        onCancel={() => setIsOpen(false)}
      />
    </>
  )
}

describe('ConfirmSheet', () => {
  it('is a modal dialog named by its title and described by its message', () => {
    renderConfirm()
    const dialog = screen.getByRole('dialog', { name: 'Delete Spring 2027?' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAccessibleDescription("Spring 2027 and its 2 planned classes will be deleted. This can't be undone.")
  })

  it('starts on Cancel, so Enter by accident never confirms', async () => {
    const { user, onConfirm, onCancel } = renderConfirm()
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(onConfirm).not.toHaveBeenCalled()
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('confirms only with the confirm button', async () => {
    const { user, onConfirm, onCancel } = renderConfirm()
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    expect(onCancel).not.toHaveBeenCalled()
  })

  it('cancels with Escape and with a press on the backdrop', async () => {
    const { user, onCancel, onConfirm } = renderConfirm()
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('dialog').previousElementSibling) // the backdrop
    expect(onCancel).toHaveBeenCalledTimes(2)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('edge case: a press that starts inside the dialog and ends on the backdrop does not cancel', () => {
    const { onCancel } = renderConfirm()
    const backdrop = screen.getByRole('dialog').previousElementSibling
    fireEvent.pointerDown(screen.getByRole('heading', { name: 'Delete Spring 2027?' }))
    fireEvent.click(backdrop)
    expect(onCancel).not.toHaveBeenCalled()
  })

  it('edge case: works without a message and with a custom cancel label', () => {
    renderConfirm({ message: undefined, cancelLabel: 'Keep it' })
    expect(screen.getByRole('dialog')).not.toHaveAttribute('aria-describedby')
    expect(screen.getByRole('button', { name: 'Keep it' })).toHaveFocus()
  })

  it('keeps Tab inside the dialog', async () => {
    // jsdom has no layout, and Sheet skips elements with no boxes (hidden ones), so give everything a box.
    jest.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{ width: 1, height: 1 }])
    const { user } = renderConfirm()
    const cancel = screen.getByRole('button', { name: 'Cancel' })
    const confirm = screen.getByRole('button', { name: 'Delete' })

    await user.tab()
    expect(confirm).toHaveFocus()
    await user.tab() // wraps around
    expect(cancel).toHaveFocus()
    await user.tab({ shift: true }) // and backwards
    expect(confirm).toHaveFocus()
  })

  it('makes the app inert while open and gives focus back to the opener after closing', async () => {
    const root = document.createElement('div')
    root.id = 'root'
    document.body.appendChild(root)
    const onConfirm = jest.fn()
    const user = userEvent.setup()
    render(<Harness onConfirm={onConfirm} />, { container: root })

    const opener = screen.getByRole('button', { name: 'Remove class' })
    await user.click(opener)
    expect(root).toHaveAttribute('inert')
    expect(document.body.style.overflow).toBe('hidden')

    await user.click(screen.getByRole('button', { name: 'Remove' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
    // The sheet unmounts after its exit animation (a timeout when jsdom fires no animationend).
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(root).not.toHaveAttribute('inert')
    expect(document.body.style.overflow).toBe('')
    expect(opener).toHaveFocus()
  })
})

import { describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import SemesterSelector from '../../../src/components/semesters/SemesterSelector'

const fall = { id: 'fall', name: 'Fall 2026', season: 'Fall', year: 2026 }
const spring = { id: 'spring', name: 'Spring 2027', season: 'Spring', year: 2027 }
const legacy = { id: 'plan', name: 'My plan', season: null, year: null }

function renderSelector(props = {}) {
  const handlers = {
    onSelectSemester: jest.fn(),
    onAddSemester: jest.fn(),
    onDeleteSemester: jest.fn(),
    ...Object.fromEntries(Object.entries(props).filter(([key]) => key.startsWith('on'))),
  }
  const user = userEvent.setup()
  render(
    <SemesterSelector
      semesters={[fall, spring, legacy]}
      selectedSemester="spring"
      semesterCreditsById={{ fall: 12, spring: 19 }}
      {...props}
      {...handlers}
    />
  )
  return { user, ...handlers }
}

const trigger = () => screen.getByRole('button', { name: /^Semester:/ })
const item = name => screen.getByRole('menuitemradio', { name: new RegExp(`^${name}`) })

describe('SemesterSelector: mouse use', () => {
  it('names the selected semester and opens a menu with every semester and its credits', async () => {
    const { user } = renderSelector()
    expect(trigger()).toHaveAccessibleName('Semester: Spring 2027')
    expect(trigger()).toHaveAttribute('aria-expanded', 'false')

    await user.click(trigger())
    expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('menu', { name: /Spring 2027/ })).toBeInTheDocument()
    expect(screen.getAllByRole('menuitemradio')).toHaveLength(3)
    expect(item('Fall 2026')).toHaveTextContent('12 cr')
    expect(item('Spring 2027')).toHaveAttribute('aria-checked', 'true')
    expect(item('Fall 2026')).toHaveAttribute('aria-checked', 'false')
    expect(item('My plan')).toHaveTextContent('No term · 0 cr')
  })

  it('selects a semester, closes and returns focus to the button', async () => {
    const { user, onSelectSemester } = renderSelector()
    await user.click(trigger())
    await user.click(item('Fall 2026'))

    expect(onSelectSemester).toHaveBeenCalledWith('fall')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger()).toHaveFocus()
  })

  it('AC-4.8 picking the semester that is already selected still reports it (the page uses it to go back there)', async () => {
    const { user, onSelectSemester } = renderSelector()
    await user.click(trigger())
    await user.click(item('Spring 2027'))
    expect(onSelectSemester).toHaveBeenCalledWith('spring')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('offers Add semester and Delete <selected semester>', async () => {
    const { user, onAddSemester, onDeleteSemester } = renderSelector()
    await user.click(trigger())
    await user.click(screen.getByRole('menuitem', { name: 'Add semester' }))
    expect(onAddSemester).toHaveBeenCalledTimes(1)

    await user.click(trigger())
    await user.click(screen.getByRole('menuitem', { name: 'Delete Spring 2027' }))
    expect(onDeleteSemester).toHaveBeenCalledWith('spring')
  })

  it('closes on a press outside without selecting anything', async () => {
    const { user, onSelectSemester } = renderSelector()
    await user.click(trigger())
    await user.click(document.body)
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(onSelectSemester).not.toHaveBeenCalled()
  })

  it('edge cases: no Delete item without a selected semester or a delete handler', async () => {
    const { user } = renderSelector({ selectedSemester: null, onDeleteSemester: undefined })
    expect(trigger()).toHaveAccessibleName('Semester: none selected')
    expect(trigger()).toHaveTextContent('Select semester')
    await user.click(trigger())
    expect(screen.queryByRole('menuitem', { name: /^Delete/ })).not.toBeInTheDocument()
  })
})

describe('SemesterSelector: keyboard use', () => {
  it('opens with ArrowDown and focuses the selected semester', async () => {
    const { user } = renderSelector()
    trigger().focus()
    await user.keyboard('{ArrowDown}')
    expect(item('Spring 2027')).toHaveFocus()
  })

  it('AC-2.6 moves with the arrow keys (wrapping), Home and End, and selects with Enter', async () => {
    const { user, onSelectSemester } = renderSelector()
    trigger().focus()
    await user.keyboard('{ArrowDown}')

    await user.keyboard('{ArrowDown}')
    expect(item('My plan')).toHaveFocus()
    await user.keyboard('{End}')
    expect(screen.getByRole('menuitem', { name: 'Delete Spring 2027' })).toHaveFocus()
    await user.keyboard('{ArrowDown}') // wraps to the first item
    expect(item('Fall 2026')).toHaveFocus()
    await user.keyboard('{ArrowUp}') // and back to the last
    expect(screen.getByRole('menuitem', { name: 'Delete Spring 2027' })).toHaveFocus()
    await user.keyboard('{Home}')
    expect(item('Fall 2026')).toHaveFocus()

    await user.keyboard('{Enter}')
    expect(onSelectSemester).toHaveBeenCalledWith('fall')
    expect(trigger()).toHaveFocus()
  })

  it('failure case: Escape closes without selecting and returns focus to the button', async () => {
    const { user, onSelectSemester } = renderSelector()
    trigger().focus()
    await user.keyboard('{ArrowDown}{ArrowDown}{Escape}')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger()).toHaveFocus()
    expect(onSelectSemester).not.toHaveBeenCalled()
  })

  it('Tab closes the menu', async () => {
    const { user } = renderSelector()
    trigger().focus()
    await user.keyboard('{ArrowDown}')
    await user.tab()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })
})

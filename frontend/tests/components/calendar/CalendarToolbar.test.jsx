import { afterEach, describe, expect, it, jest } from '@jest/globals'
import { cleanup, render, screen, within } from '@testing-library/react'
import Calendar from '../../../src/components/calendar/Calendar'

jest.mock('../../../src/hooks/useCalendarState', () => ({
  useCalendarState: () => ({
    view: 'week',
    setView: () => {},
    getCourseColor: () => '',
  }),
}))

jest.mock('../../../src/hooks/useScrollIdle', () => ({
  useScrollIdle: () => false,
}))

jest.mock('../../../src/components/calendar/CalendarGrid', () => ({
  __esModule: true,
  default: () => null,
}))

jest.mock('../../../src/components/calendar/CalendarShortcut', () => ({
  __esModule: true,
  default: () => null,
}))

afterEach(cleanup)

describe('Calendar semester jump layout', () => {
  it('keeps Summer beside the view switch on desktop and below it on mobile, opposite Fall', () => {
    render(
      <Calendar
        semesters={[
          { id: 'fall', name: 'Fall 2026', season: 'Fall', year: 2026 },
          { id: 'spring', name: 'Spring 2027', season: 'Spring', year: 2027 },
          { id: 'summer', name: 'Summer 2027', season: 'Summer', year: 2027 },
        ]}
        selectedSemester="spring"
        now={new Date(2027, 1, 1)}
        onSelectSemester={() => null}
      />,
    )

    const summerButtons = screen.getAllByRole('button', { name: 'Go to Summer 2027' })
    expect(summerButtons).toHaveLength(2)
    const [desktopSummer, mobileSummer] = summerButtons
    const viewSwitcher = screen.getByRole('group', { name: 'Calendar view' })
    const toolbar = viewSwitcher.parentElement.parentElement
    const mobileRow = mobileSummer.parentElement.parentElement

    expect(viewSwitcher.parentElement).toContainElement(desktopSummer)
    expect(mobileRow).toHaveClass('sm:hidden')
    expect(mobileRow.previousElementSibling).toBe(toolbar)
    expect(mobileSummer.parentElement).toHaveClass('ml-auto')
    expect(within(mobileRow).getByRole('button', { name: 'Go to Fall 2026' })).toBeInTheDocument()
  })
})

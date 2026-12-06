// AC-4.7 / AC-4.8: with only Spring 2027 planned, pressing Today in December must leave a way back to Spring 2027.
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Calendar from '../../../src/components/calendar/Calendar'

jest.mock('../../../src/hooks/useCalendarState', () => ({
  useCalendarState: () => ({ view: 'week', setView: () => {}, getCourseColor: () => '' }),
}))
// The pill only shows once scrolling has stopped; in these tests the calendar is always at rest.
jest.mock('../../../src/hooks/useScrollIdle', () => ({ useScrollIdle: () => true }))

// The real grid needs layout and scrolling (not in jsdom). This stand-in records what Calendar asks of it, and the
// tests report the visible days back the way the grid does after it scrolls.
let mockGrid = null
jest.mock('../../../src/components/calendar/CalendarGrid', () => ({
  __esModule: true,
  default: (props) => {
    mockGrid = props
    return null
  },
}))

afterEach(cleanup)
beforeEach(() => { mockGrid = null })

const d = (y, m, day) => new Date(y, m - 1, day)
const spring = { id: 'spring', name: 'Spring 2027', season: 'Spring', year: 2027 }
const now = new Date(2026, 11, 5, 10) // Saturday, December 5, 2026

function renderOneSemester(props = {}) {
  const onAutoSelectSemester = jest.fn()
  const user = userEvent.setup()
  const ui = extra => (
    <Calendar
      semesters={[spring]}
      selectedSemester="spring"
      onSelectSemester={jest.fn()}
      onAutoSelectSemester={onAutoSelectSemester}
      now={now}
      {...props}
      {...extra}
    />
  )
  const view = render(ui())
  return { user, onAutoSelectSemester, rerender: extra => view.rerender(ui(extra)) }
}

const showWeek = (start, end) => act(() => mockGrid.onVisibleRangeChange(start, end))
const pill = () => screen.getByTestId('calendar-shortcut')

describe('back to the selected semester', () => {
  it('AC-4.7 one semester: Today, then the pill offers Spring 2027 and glides back to it', async () => {
    const { user, onAutoSelectSemester } = renderOneSemester()
    // Spring 2027 is entirely in the future, so the calendar opens on its first week.
    expect(mockGrid.jumpRequest.date).toEqual(d(2027, 1, 1))
    await showWeek(d(2026, 12, 27), d(2027, 1, 2))
    expect(pill()).toHaveAccessibleName('Go to today')

    await user.click(pill())
    expect(mockGrid.jumpRequest).toMatchObject({ date: now, smooth: true })
    await showWeek(d(2026, 11, 29), d(2026, 12, 5)) // the grid arrived at this week

    // The bug: nothing led back to Spring 2027 here. Now the pill does.
    expect(pill()).toHaveAccessibleName('Go back to Spring 2027')
    expect(pill()).toHaveTextContent('Spring 2027')
    const before = mockGrid.jumpRequest.id
    await user.click(pill())
    expect(mockGrid.jumpRequest).toMatchObject({ date: d(2027, 1, 1), smooth: true })
    expect(mockGrid.jumpRequest.id).toBeGreaterThan(before)

    await showWeek(d(2026, 12, 27), d(2027, 1, 2)) // arrived
    expect(pill()).toHaveAccessibleName('Go to today')
    expect(onAutoSelectSemester).not.toHaveBeenCalled() // still the same semester: nothing to re-select
  })

  it('AC-4.8 picking the selected semester again from the menu glides back to it', async () => {
    const { rerender } = renderOneSemester()
    await showWeek(d(2026, 11, 29), d(2026, 12, 5))
    const before = mockGrid.jumpRequest.id

    rerender({ returnToSemesterRequest: 1 })
    expect(mockGrid.jumpRequest).toMatchObject({ date: d(2027, 1, 1), smooth: true })
    expect(mockGrid.jumpRequest.id).toBeGreaterThan(before)

    // Edge case: re-rendering with the same request number doesn't jump again.
    const after = mockGrid.jumpRequest.id
    rerender({ returnToSemesterRequest: 1 })
    expect(mockGrid.jumpRequest.id).toBe(after)
  })

  it('edge case: a calendar that cannot change semesters only ever offers Today', async () => {
    renderOneSemester({ onSelectSemester: undefined })
    await showWeek(d(2026, 11, 29), d(2026, 12, 5))
    expect(screen.queryByTestId('calendar-shortcut')).not.toBeInTheDocument()
  })
})

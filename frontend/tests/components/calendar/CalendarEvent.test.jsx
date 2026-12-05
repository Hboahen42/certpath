import { afterEach, describe, expect, it } from '@jest/globals'
import { cleanup, render, screen } from '@testing-library/react'
import CalendarEvent from '../../../src/components/calendar/CalendarEvent'

afterEach(cleanup)

const course = {
  courseCode: 'PL120',
  section: '01',
  title: 'Symbolic Logic I',
}

const meeting = {
  startTime: '11:00',
  endTime: '11:50',
  location: 'Carnahan Hall 202',
}

function renderEvent({ blockWidth = 120, blockHeight = 53.3 } = {}) {
  render(
    <CalendarEvent
      course={course}
      meeting={meeting}
      color="bg-course-1"
      blockWidth={blockWidth}
      blockHeight={blockHeight}
    />,
  )
  return screen.getByRole('button')
}

describe('CalendarEvent', () => {
  it('shows time and location instead of the course title in a 50-minute block', () => {
    const event = renderEvent()

    expect(event).toHaveTextContent('PL 120-01')
    expect(event).toHaveTextContent('11–11:50 AM')
    expect(event).toHaveTextContent('Carnahan Hall 202')
    expect(event).not.toHaveTextContent('Symbolic Logic I')
    expect(event).toHaveAttribute('aria-label', expect.stringContaining('11–11:50 AM'))
  })

  it('prioritizes location and omits time when only one detail line fits', () => {
    const event = renderEvent({ blockHeight: 42 })

    expect(event).toHaveTextContent('PL 120-01')
    expect(event).toHaveTextContent('Carnahan Hall 202')
    expect(event).not.toHaveTextContent('Symbolic Logic I')
    expect(event).not.toHaveTextContent('11–11:50 AM')
  })

  it('shows location in a compact block when it fits after the course code', () => {
    const event = renderEvent({ blockWidth: 60 })

    expect(event).toHaveTextContent('PL 120-01')
    expect(event).toHaveTextContent('Carnahan Hall 202')
    expect(event).not.toHaveTextContent('11–11:50 AM')
    expect(event).not.toHaveTextContent('Symbolic Logic I')
  })
})

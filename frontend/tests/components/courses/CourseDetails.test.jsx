import { describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CourseDetails from '../../../src/components/courses/CourseDetails'

const meeting = {
  id: 'meeting-1',
  days: '24',
  startTime: '15:00',
  endTime: '16:15',
  startDate: '2027-01-19',
  endDate: '2027-05-14',
  location: 'Carnahan Hall 202',
}

function renderDetails(meetings = [meeting]) {
  render(
    <CourseDetails
      course={{
        id: 'course-1',
        courseCode: 'CS 101',
        title: 'Intro to Computing',
        credits: 3,
        meetings,
      }}
      semesterName="Spring 2027"
      isOpen
      onClose={jest.fn()}
      onDelete={jest.fn()}
    />
  )
}

describe('CourseDetails meeting rows', () => {
  it('shows short day codes and full time separately from the location', () => {
    renderDetails()

    const timeRow = screen.getByText('3:00pm - 4:15pm').closest('li')
    const datesRow = screen.getByText('Jan 19 – May 14, 2027').closest('li')
    const locationRow = screen.getByText('Carnahan Hall 202').closest('li')
    const rows = Array.from(timeRow.parentElement.children)

    expect(timeRow).toHaveTextContent('TuTh: 3:00pm - 4:15pm')
    expect(timeRow).not.toHaveTextContent('Jan 19')
    expect(timeRow).not.toHaveTextContent('Carnahan Hall 202')
    expect(datesRow).toHaveTextContent('Dates: Jan 19 – May 14, 2027')
    expect(locationRow).not.toBe(timeRow)
    expect(locationRow).toHaveTextContent('Location: Carnahan Hall 202')
    expect(locationRow.querySelector('svg')).not.toBeNull()
    expect(rows.indexOf(timeRow)).toBeLessThan(rows.indexOf(datesRow))
    expect(rows.indexOf(datesRow)).toBeLessThan(rows.indexOf(locationRow))
  })

  it('combines Monday, Wednesday and Friday without commas', () => {
    renderDetails([{ ...meeting, id: 'meeting-mwf', days: '135' }])

    expect(screen.getByText('3:00pm - 4:15pm').closest('li'))
      .toHaveTextContent('MWF: 3:00pm - 4:15pm')
  })

  it('keeps unscheduled meeting information and omits an empty location row', () => {
    renderDetails([{ id: 'meeting-2', days: '', startTime: null, endTime: null, location: null }])

    expect(screen.getByText('Online / no set time')).toBeInTheDocument()
    expect(screen.queryByText('Dates')).not.toBeInTheDocument()
    expect(screen.queryByText('Location')).not.toBeInTheDocument()
  })
})

describe('Removing a class (issue #2)', () => {
  function renderRemovable() {
    const onDelete = jest.fn()
    const user = userEvent.setup()
    render(
      <CourseDetails
        course={{ id: 'course-1', courseCode: 'CS 101', title: 'Intro to Computing', credits: 3, meetings: [meeting] }}
        semesterName="Spring 2027"
        isOpen
        onClose={jest.fn()}
        onDelete={onDelete}
      />
    )
    return { user, onDelete }
  }

  it('AC-3.11 Remove class asks first, then removes that class', async () => {
    const { user, onDelete } = renderRemovable()
    await user.click(screen.getByRole('button', { name: 'Remove class' }))
    expect(screen.getByRole('heading', { name: 'Remove CS 101?' })).toBeInTheDocument()
    expect(screen.getByText(/Intro to Computing will be taken out of Spring 2027/)).toBeInTheDocument()
    expect(onDelete).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Remove' }))
    expect(onDelete).toHaveBeenCalledTimes(1)
    expect(onDelete).toHaveBeenCalledWith('course-1')
  })

  it('edge case: Cancel keeps the class', async () => {
    const { user, onDelete } = renderRemovable()
    await user.click(screen.getByRole('button', { name: 'Remove class' }))
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(onDelete).not.toHaveBeenCalled()
    // The confirm sheet stays mounted until its exit animation ends (jsdom never plays it), so check behaviour:
    // asking again works, and only that second confirmation removes the class.
    await user.click(screen.getByRole('button', { name: 'Remove class' }))
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    expect(onDelete).toHaveBeenCalledTimes(1)
  })
})

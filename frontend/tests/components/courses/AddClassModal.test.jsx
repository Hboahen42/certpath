import { describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AddClassModal from '../../../src/components/courses/AddClassModal'

// The catalog tab loads SEMO data through Supabase, which needs Vite's import.meta.env. These tests cover the
// manual form, so the catalog tab is replaced by a placeholder.
jest.mock('../../../src/components/courses/CatalogSearch', () => ({
  __esModule: true,
  default: function MockCatalogSearch() {
    return 'Catalog search placeholder'
  },
}))

const fall = { id: 'fall', name: 'Fall 2026', season: 'Fall', year: 2026, termCode: null }
const spring = { id: 'spring', name: 'Spring 2027', season: 'Spring', year: 2027, termCode: null }
const summer = { id: 'summer', name: 'Summer 2027', season: 'Summer', year: 2027, termCode: null }

// Planned courses worth `credits` in total (3 each plus a remainder), all in `semesterId`.
const coursesWorth = (credits, semesterId = 'fall') => {
  const courses = []
  for (let i = 0, left = credits; left > 0; i += 1, left -= 3) {
    courses.push({ id: `${semesterId}-${i}`, semester: semesterId, courseCode: `MA${101 + i}`, credits: Math.min(3, left), meetings: [] })
  }
  return courses
}

function renderModal(props = {}) {
  // A test can pass its own handler (e.g. an onAdd that fails); the one actually used is returned.
  const handlers = {
    onClose: jest.fn(),
    onAdd: jest.fn(async () => ({ error: null })),
    onAddSection: jest.fn(async () => ({ error: null })),
    onLinkTerm: jest.fn(async () => ({ error: null })),
    ...Object.fromEntries(Object.entries(props).filter(([key]) => key.startsWith('on'))),
  }
  const user = userEvent.setup()
  render(<AddClassModal isOpen semester={fall} semesters={[fall]} existingCourses={[]} {...props} {...handlers} />)
  return { user, ...handlers }
}

const field = label => screen.getByLabelText(label)
const submitButton = (name = 'Add class') => screen.getByRole('button', { name })
// Time and date inputs: set the value the way the browser's picker reports it.
const setValue = (input, value) => fireEvent.change(input, { target: { value } })

async function fillBasics(user, { code = 'CS445', title = 'Software Engineering', credits = '3' } = {}) {
  await user.type(field('Course code'), code)
  await user.type(field('Title'), title)
  if (credits !== '') await user.type(field('Credits'), credits)
}

describe('AddClassModal: adding a class (expected use)', () => {
  it('opens on the manual form with the course code focused', () => {
    renderModal()
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Add class')
    expect(screen.getByRole('tab', { name: 'Manual Entry' })).toHaveAttribute('aria-selected', 'true')
    expect(field('Course code')).toHaveFocus()
    expect(field('Course code')).toHaveAccessibleDescription('2 letters + 3 numbers, like CS445')
  })

  it('AC-3.1 saves a class with a quick-fill meeting and clears the form', async () => {
    const { user, onAdd } = renderModal()
    await fillBasics(user, { code: 'cs445' }) // typed in lower case
    expect(field('Course code')).toHaveValue('CS445')

    await user.click(screen.getByRole('button', { name: 'MWF · 50 min' }))
    expect(screen.getByRole('button', { name: 'Monday' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Tuesday' })).toHaveAttribute('aria-pressed', 'false')
    expect(field('Starts')).toHaveValue('09:00')
    expect(field('Ends')).toHaveValue('09:50')
    await user.type(field('Location'), '  Dempster 101 ')

    await user.click(submitButton())

    expect(onAdd).toHaveBeenCalledTimes(1)
    expect(onAdd).toHaveBeenCalledWith({
      courseCode: 'CS445',
      title: 'Software Engineering',
      credits: 3,
      meetings: [{ days: '135', startTime: '09:00', endTime: '09:50', location: 'Dempster 101', startDate: null, endDate: null }],
    }, 'fall')
    await waitFor(() => expect(field('Course code')).toHaveValue(''))
  })

  it('AC-3.6 saves an online class with no set time and no credits', async () => {
    const { user, onAdd } = renderModal()
    await fillBasics(user, { credits: '' })
    await user.click(screen.getByRole('switch', { name: 'No set time (online)' }))

    expect(screen.queryByRole('group', { name: 'Days' })).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Starts')).not.toBeInTheDocument()
    expect(field('Location')).toHaveAttribute('placeholder', 'Optional, e.g. Online')

    await user.click(submitButton())
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({
      credits: null,
      meetings: [{ days: '', startTime: null, endTime: null, location: null, startDate: null, endDate: null }],
    }), 'fall')
  })

  it('adds and removes extra meeting times, up to four', async () => {
    const { user } = renderModal()
    expect(screen.getByRole('group', { name: 'Meeting time' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Add another meeting time' }))
    expect(screen.getByRole('group', { name: 'Meeting 1' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Meeting 2' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Add another meeting time' }))
    await user.click(screen.getByRole('button', { name: 'Add another meeting time' }))
    expect(screen.getByRole('group', { name: 'Meeting 4' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add another meeting time' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Remove meeting 4' }))
    await user.click(screen.getByRole('button', { name: 'Remove meeting 3' }))
    await user.click(screen.getByRole('button', { name: 'Remove meeting 2' }))
    expect(screen.getByRole('group', { name: 'Meeting time' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Remove meeting/ })).not.toBeInTheDocument()
  })

  it('switches to the catalog tab and back', async () => {
    const { user } = renderModal()
    await user.click(screen.getByRole('tab', { name: 'Search Catalog' }))
    expect(screen.getByText('Catalog search placeholder')).toBeInTheDocument()
    expect(screen.queryByLabelText('Course code')).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Manual Entry' }))
    expect(field('Course code')).toBeInTheDocument()
  })

  it('closes with Cancel, the close button and Escape', async () => {
    const { user, onClose } = renderModal()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(3)
  })
})

describe('AddClassModal: validation (failure cases)', () => {
  it('AC-3.2 shows every required-field error, marks the fields invalid and focuses the first one', async () => {
    const { user, onAdd } = renderModal()
    await user.click(submitButton())

    expect(onAdd).not.toHaveBeenCalled()
    expect(field('Course code')).toHaveFocus()
    expect(field('Course code')).toBeInvalid()
    expect(field('Course code')).toHaveAccessibleDescription('Course code is required')
    expect(field('Title')).toHaveAccessibleDescription('Course title is required')
    expect(screen.getByRole('group', { name: 'Days' })).toHaveAccessibleDescription('Select at least one meeting day')
    expect(field('Starts')).toHaveAccessibleDescription('Start and end times are required')
  })

  it('rejects a badly formatted course code (TC-05: C3445)', async () => {
    const { user, onAdd } = renderModal()
    await fillBasics(user, { code: 'C3445' })
    await user.click(screen.getByRole('button', { name: 'TTh · 75 min' }))
    await user.click(submitButton())

    expect(onAdd).not.toHaveBeenCalled()
    expect(field('Course code')).toHaveAccessibleDescription('Course code must be in format AA999 (e.g., CS445)')
  })

  it('rejects a course already in the semester (TC-06)', async () => {
    const { user, onAdd } = renderModal({ existingCourses: [{ id: 'x', courseCode: 'CS445', credits: 3, meetings: [] }] })
    await fillBasics(user)
    await user.click(screen.getByRole('button', { name: 'TTh · 75 min' }))
    await user.click(submitButton())

    expect(onAdd).not.toHaveBeenCalled()
    expect(field('Course code')).toHaveAccessibleDescription('This course already exists in this semester')
  })

  it('AC-3.5 rejects an end time before the start time, then clears the error once fixed', async () => {
    const { user, onAdd } = renderModal()
    await fillBasics(user)
    await user.click(screen.getByRole('button', { name: 'Wednesday' }))
    setValue(field('Starts'), '14:00')
    setValue(field('Ends'), '13:00')
    await user.click(submitButton())

    expect(onAdd).not.toHaveBeenCalled()
    expect(field('Starts')).toHaveFocus()
    expect(field('Ends')).toHaveAccessibleDescription('End time must be after start time')

    setValue(field('Ends'), '15:15')
    expect(screen.queryByText('End time must be after start time')).not.toBeInTheDocument()
    await user.click(submitButton())
    expect(onAdd).toHaveBeenCalledTimes(1)
  })

  it('rejects class dates that end before they start', async () => {
    const { user, onAdd } = renderModal()
    await fillBasics(user)
    await user.click(screen.getByRole('button', { name: 'MWF · 50 min' }))
    setValue(field('Starts on'), '2026-12-01')
    setValue(field('Ends on'), '2026-09-01')
    await user.click(submitButton())

    expect(onAdd).not.toHaveBeenCalled()
    expect(field('Ends on')).toHaveFocus()
    expect(field('Ends on')).toHaveAccessibleDescription('End date must be on or after the start date')
  })

  it('AC-3.9 keeps the form and shows the message when saving fails', async () => {
    const { user, onAdd } = renderModal({ onAdd: jest.fn(async () => ({ error: 'Could not save the class. Try again.' })) })
    await fillBasics(user)
    await user.click(screen.getByRole('button', { name: 'MWF · 50 min' }))
    await user.click(submitButton())

    expect(onAdd).toHaveBeenCalledTimes(1)
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save the class. Try again.')
    expect(field('Course code')).toHaveValue('CS445')
    expect(submitButton()).toBeEnabled()
  })
})

describe('AddClassModal: SEMO credit-hour limits (REQ-4 / TC-07)', () => {
  it('TC-07: refuses a class that would take a fall semester above 20 credit hours', async () => {
    const { user, onAdd } = renderModal({ existingCourses: coursesWorth(18) })
    await fillBasics(user, { credits: '3' })
    await user.click(screen.getByRole('button', { name: 'MWF · 50 min' }))
    await user.click(submitButton())

    expect(onAdd).not.toHaveBeenCalled()
    expect(field('Credits')).toHaveFocus()
    expect(field('Credits')).toBeInvalid()
    expect(field('Credits')).toHaveAccessibleDescription(
      'This would bring Fall 2026 to 21 credit hours. SEMO allows at most 20 in a fall or spring semester'
    )
  })

  it('edge case: allows 19-20 credit hours with an advisor-approval note while typing', async () => {
    const { user, onAdd } = renderModal({ existingCourses: coursesWorth(18) })
    await fillBasics(user, { credits: '2' })

    expect(field('Credits')).toHaveAccessibleDescription(
      'Fall 2026 would have 20 credit hours. More than 18 credit hours needs advisor approval at SEMO.'
    )
    await user.click(screen.getByRole('button', { name: 'MWF · 50 min' }))
    await user.click(submitButton())
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ credits: 2 }), 'fall')
  })

  it('uses the summer limits: 9 normal, 13 at most', async () => {
    const { user, onAdd } = renderModal({ semester: summer, semesters: [summer], existingCourses: coursesWorth(9, 'summer') })
    await fillBasics(user, { credits: '4' })
    expect(field('Credits')).toHaveAccessibleDescription(
      'Summer 2027 would have 13 credit hours. More than 9 credit hours needs advisor approval at SEMO.'
    )

    await user.clear(field('Credits'))
    await user.type(field('Credits'), '5')
    await user.click(screen.getByRole('button', { name: 'MWF · 50 min' }))
    await user.click(submitButton())
    expect(onAdd).not.toHaveBeenCalled()
    expect(field('Credits')).toHaveAccessibleDescription(
      'This would bring Summer 2027 to 14 credit hours. SEMO allows at most 13 in a summer term'
    )
  })

  it('says when the semester is already at its maximum, but still accepts a class without credits', async () => {
    const { user, onAdd } = renderModal({ existingCourses: coursesWorth(20) })
    expect(screen.getByRole('status')).toHaveTextContent(
      'Fall 2026 already has 20 credit hours, the most SEMO allows in a fall or spring semester. Remove a class to add another with credits.'
    )

    await fillBasics(user, { credits: '' })
    await user.click(screen.getByRole('button', { name: 'MWF · 50 min' }))
    await user.click(submitButton())
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ credits: null }), 'fall')
  })

  it('edge case: an eighth course is accepted (the 7-course limit is gone)', async () => {
    const seven = Array.from({ length: 7 }, (_, i) => ({ id: `c${i}`, courseCode: `MA${101 + i}`, credits: 2, meetings: [] }))
    const { user, onAdd } = renderModal({ existingCourses: seven })
    await fillBasics(user, { credits: '3' })
    await user.click(screen.getByRole('button', { name: 'MWF · 50 min' }))
    await user.click(submitButton())
    expect(onAdd).toHaveBeenCalledTimes(1)
  })
})

describe('AddClassModal: class dates pick the semester', () => {
  it('AC-3.7 adds a class dated in spring to Spring 2027 and says so', async () => {
    const allCourses = [...coursesWorth(6, 'fall'), ...coursesWorth(3, 'spring')]
    const { user, onAdd } = renderModal({ semesters: [fall, spring], allCourses, existingCourses: coursesWorth(6, 'fall') })
    await fillBasics(user)
    await user.click(screen.getByRole('button', { name: 'MWF · 50 min' }))
    setValue(field('Starts on'), '2027-01-19')
    setValue(field('Ends on'), '2027-05-14')

    expect(field('Ends on')).toHaveAccessibleDescription('These dates are in Spring 2027, so the class will be added there.')
    await user.click(submitButton('Add to Spring 2027'))
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({
      meetings: [expect.objectContaining({ startDate: '2027-01-19', endDate: '2027-05-14' })],
    }), 'spring')
  })

  it('AC-8.7 checks the credit limit of the semester the class moves into', async () => {
    const allCourses = [...coursesWorth(3, 'fall'), ...coursesWorth(20, 'spring')]
    const { user, onAdd } = renderModal({ semesters: [fall, spring], allCourses, existingCourses: coursesWorth(3, 'fall') })
    await fillBasics(user, { credits: '3' })
    await user.click(screen.getByRole('button', { name: 'MWF · 50 min' }))
    setValue(field('Starts on'), '2027-02-01')
    await user.click(submitButton('Add to Spring 2027'))

    expect(onAdd).not.toHaveBeenCalled()
    expect(field('Credits')).toHaveAccessibleDescription(
      'This would bring Spring 2027 to 23 credit hours. SEMO allows at most 20 in a fall or spring semester'
    )
  })
})

describe('AddClassModal: editing a class', () => {
  const editing = {
    id: 'edit-me',
    semester: 'fall',
    courseCode: 'CS445',
    title: 'Software Engineering',
    credits: 3,
    meetings: [{ days: '24', startTime: '11:00', endTime: '12:15', location: 'Dempster 101', startDate: null, endDate: null }],
  }

  it('fills the form, hides the tabs and saves the changes', async () => {
    const { user, onAdd } = renderModal({ editingCourse: editing, allCourses: [editing], existingCourses: [editing] })
    expect(screen.getByRole('dialog')).toHaveAccessibleName('Edit class')
    expect(screen.queryByRole('tab')).not.toBeInTheDocument()
    expect(field('Course code')).toHaveValue('CS445')
    expect(field('Credits')).toHaveValue(3)
    expect(screen.getByRole('button', { name: 'Tuesday' })).toHaveAttribute('aria-pressed', 'true')
    expect(field('Starts')).toHaveValue('11:00')

    await user.clear(field('Title'))
    await user.type(field('Title'), 'Software Engineering I')
    await user.click(submitButton('Save changes'))
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ courseCode: 'CS445', title: 'Software Engineering I' }), 'fall')
  })

  it('AC-3.8 edge case: leaves the edited class out of the duplicate and credit checks', async () => {
    // 17 other credits + this class's 3 = 20: allowed, even though the class itself is in the list.
    const allCourses = [editing, ...coursesWorth(17)]
    const { user, onAdd } = renderModal({ editingCourse: editing, allCourses, existingCourses: allCourses })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    await user.click(submitButton('Save changes'))
    expect(onAdd).toHaveBeenCalledTimes(1)
  })
})

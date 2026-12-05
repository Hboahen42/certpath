import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import CatalogSearch from '../../../src/components/courses/CatalogSearch'
import { fetchCatalogPage } from '../../../src/services/catalogService'
import { listCatalogTerms } from '../../../src/services/semesterService'

// The real services call Supabase (which needs Vite's import.meta.env). The hooks on top of them
// (useCatalogSearch with its debounce and paging, useCatalogTerms) run for real.
jest.mock('../../../src/services/catalogService', () => ({
  __esModule: true,
  MIN_QUERY_LENGTH: 2,
  CATALOG_PAGE_SIZE: 25,
  fetchCatalogPage: jest.fn(),
}))
jest.mock('../../../src/services/semesterService', () => ({
  __esModule: true,
  listCatalogTerms: jest.fn(),
}))

const SPRING_TERM = { termCode: '202720', label: 'Spring 2027', sections: 165, firstStart: '2027-01-19', lastEnd: '2027-05-14' }
const spring = { id: 'spring', name: 'Spring 2027', season: 'Spring', year: 2027, termCode: '202720' }
const springUnlinked = { ...spring, termCode: null }
const fall = { id: 'fall', name: 'Fall 2026', season: 'Fall', year: 2026, termCode: null }

const meeting = (id, days, startTime, endTime, extra = {}) => ({
  id, days, startTime, endTime, location: 'Dempster 105', startDate: '2027-01-19', endDate: '2027-05-14', type: 'Class', instructor: 'Ada Lovelace (P)', ...extra,
})
const CS155 = {
  courseCode: 'CS155',
  title: 'Computer Science I',
  sections: [
    { sectionId: 1, crn: '20001', section: '01', credits: 3, meetings: [meeting('m1', '135', '09:00', '09:50')] },
    { sectionId: 2, crn: '20002', section: '02', credits: 2, meetings: [meeting('m2', '24', '13:00', '14:15')] },
  ],
}
const MA223 = {
  courseCode: 'MA223',
  title: 'Statistics',
  sections: [{ sectionId: 3, crn: '20003', section: '01', credits: 3, meetings: [meeting('m3', '24', '09:30', '10:45')] }],
}
const CY201 = {
  courseCode: 'CY201',
  title: 'Intro to Cybersecurity',
  sections: [{
    sectionId: 4, crn: '20004', section: '70', credits: 3,
    meetings: [meeting('m4', '', null, null, { location: 'WEB', instructor: 'Grace Hopper', startDate: null, endDate: null })],
  }],
}

// Two pages when browsing (CS155 + MA223, then CY201); one page of CS155 when searching.
const pageOf = (courses, hasMore) => ({ data: { courses, hasMore }, error: null })
function catalogPages({ query, offset }) {
  if (query) return Promise.resolve(pageOf([CS155], false))
  return Promise.resolve(offset === 0 ? pageOf([CS155, MA223], true) : pageOf([CY201], false))
}

// Planned courses worth `credits` in total, 3 each plus a remainder, with no meeting times.
const coursesWorth = credits => {
  const courses = []
  for (let i = 0, left = credits; left > 0; i += 1, left -= 3) {
    courses.push({ id: `p${i}`, semester: 'spring', courseCode: `MA${101 + i}`, credits: Math.min(3, left), meetings: [] })
  }
  return courses
}

function renderSearch(props = {}) {
  const handlers = {
    onAddSection: jest.fn(async () => ({ error: null })),
    onLinkTerm: jest.fn(async () => ({ error: null })),
    ...Object.fromEntries(Object.entries(props).filter(([key]) => key.startsWith('on'))),
  }
  const user = userEvent.setup()
  render(<CatalogSearch semester={spring} courses={[]} {...props} {...handlers} />)
  return { user, ...handlers }
}

// Section cards (each card's meeting lines are list items too, so count cards by their data attribute).
const cardCount = () => document.querySelectorAll('[data-section-id]').length
const card = sectionId => within(document.querySelector(`[data-section-id="${sectionId}"]`))
const classList = () => screen.findByRole('list', { name: 'Spring 2027 classes' })

// Types into the search box and waits for the results (the old list stays, dimmed, while a search loads).
async function search(user, text) {
  await user.type(screen.getByRole('searchbox', { name: 'Search the SEMO class schedule' }), text)
  await waitFor(() => expect(screen.getByTestId('catalog-status')).not.toHaveTextContent('Searching…'))
  return screen.getByRole('list', { name: 'Search results' })
}

beforeEach(() => {
  fetchCatalogPage.mockReset()
  fetchCatalogPage.mockImplementation(catalogPages)
  listCatalogTerms.mockReset()
  listCatalogTerms.mockResolvedValue({ data: [SPRING_TERM], error: null })
})

afterEach(() => {
  delete globalThis.IntersectionObserver
})

describe('CatalogSearch: linking a semester to a SEMO term', () => {
  it('links an unlinked semester to its matching term', async () => {
    const { user, onLinkTerm } = renderSearch({ semester: springUnlinked })
    expect(screen.getByText('Loading terms…')).toBeInTheDocument()

    const select = await screen.findByRole('combobox', { name: 'SEMO term' })
    expect(within(select).getByRole('option', { name: 'Spring 2027 · 165 sections' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Link term' }))
    expect(onLinkTerm).toHaveBeenCalledWith('202720')
  })

  it('AC-5.7 edge case: offers no term when SEMO has none for the semester', async () => {
    renderSearch({ semester: fall })
    expect(await screen.findByText(/doesn't include Fall 2026 yet \(available: Spring 2027\)/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Link term' })).not.toBeInTheDocument()
  })

  it('failure case: says when the terms fail to load', async () => {
    listCatalogTerms.mockResolvedValueOnce({ data: null, error: new Error('boom') })
    renderSearch({ semester: springUnlinked })
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load SEMO terms")
  })

  it('failure case: shows why linking failed', async () => {
    const onLinkTerm = jest.fn(async () => ({ error: { code: '23505', message: 'duplicate key value violates unique constraint "semesters_user_term_key"' } }))
    const { user } = renderSearch({ semester: springUnlinked, onLinkTerm })
    await user.click(await screen.findByRole('button', { name: 'Link term' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('You already have this semester')
  })

  it('warns about a semester linked to the wrong term and unlinks it', async () => {
    const { user, onLinkTerm } = renderSearch({ semester: { ...fall, termCode: '202720' } })
    expect(await screen.findByRole('heading', { name: "Fall 2026 is linked to SEMO's Spring 2027 term" })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Unlink Spring 2027' }))
    expect(onLinkTerm).toHaveBeenCalledWith(null)
  })
})

describe('CatalogSearch: browsing the term without typing', () => {
  it('AC-5.1 lists the first page of sections as soon as it opens, one card per section', async () => {
    renderSearch()
    expect(screen.getByTestId('catalog-status')).toHaveTextContent('Loading Spring 2027 classes…')

    const list = await classList()
    expect(fetchCatalogPage).toHaveBeenCalledWith({ termCode: '202720', query: '', offset: 0 })
    expect(list).toBeInTheDocument()
    expect(cardCount()).toBe(3)
    expect(screen.getByTestId('catalog-status')).toBeEmptyDOMElement() // no status line over the full list

    const first = card(1)
    expect(first.getByRole('heading', { name: 'CS 155 01' })).toBeInTheDocument()
    expect(first.getByText('Computer Science I')).toBeInTheDocument()
    expect(first.getByText('MWF, 9:00am - 9:50am')).toBeInTheDocument()
    expect(first.getByText('Ada Lovelace')).toBeInTheDocument() // "(P)" (primary instructor) is dropped
    expect(card(2).getByText('TuTh, 1:00pm - 2:15pm')).toBeInTheDocument()
    expect(screen.getByText(/It does not register you/)).toBeInTheDocument()
  })

  it('shows CRN, credits, room and dates behind the info button', async () => {
    const { user } = renderSearch()
    await classList()
    const details = card(1).getByRole('button', { name: 'Details for CS 155 section 01' })
    expect(details).toHaveAttribute('aria-expanded', 'false')
    expect(card(1).queryByText('20001')).not.toBeVisible()

    await user.click(details)
    expect(details).toHaveAttribute('aria-expanded', 'true')
    expect(card(1).getByText('20001')).toBeVisible()
    expect(card(1).getByText('Dempster 105')).toBeVisible()
    expect(card(1).getByText(/Jan 19/)).toBeVisible()
  })

  it('labels WEB-only locations Online and keeps physical rooms for flex sections', async () => {
    const onlineCourse = {
      courseCode: 'OL101',
      title: 'Online course',
      sections: [{
        sectionId: 10, crn: '30010', section: '01', credits: 3,
        meetings: [meeting('online', '', null, null, { location: 'web', startDate: null, endDate: null })],
      }],
    }
    const flexCourse = {
      courseCode: 'HY101',
      title: 'Flex course',
      sections: [{
        sectionId: 11, crn: '30011', section: '01', credits: 3,
        meetings: [
          meeting('classroom', '1', '09:00', '09:50', { location: 'Dempster Hall 101' }),
          meeting('online', '', null, null, { location: 'WEB', startDate: null, endDate: null }),
        ],
      }],
    }
    fetchCatalogPage.mockResolvedValue(pageOf([onlineCourse, flexCourse], false))
    const { user } = renderSearch()
    await screen.findByRole('heading', { name: 'OL 101 01' })

    await user.click(card(10).getByRole('button', { name: 'Details for OL 101 section 01' }))
    expect(card(10).getByText('Online')).toBeVisible()
    expect(card(10).queryByText('Not listed')).not.toBeInTheDocument()

    await user.click(card(11).getByRole('button', { name: 'Details for HY 101 section 01' }))
    expect(card(11).getByText('Dempster Hall 101')).toBeVisible()
    expect(card(11).queryByText('Online')).not.toBeInTheDocument()
  })

  it('loads the next page with "Show more classes" until there is none', async () => {
    const { user } = renderSearch()
    await classList()
    await user.click(screen.getByRole('button', { name: 'Show more classes' }))

    expect(fetchCatalogPage).toHaveBeenLastCalledWith({ termCode: '202720', query: '', offset: 2 })
    expect(await screen.findByRole('heading', { name: 'CY 201 70' })).toBeInTheDocument()
    expect(card(4).getByText('TBA')).toBeInTheDocument()
    expect(card(4).getByText('Grace Hopper')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Show more classes' })).not.toBeInTheDocument()
    expect(cardCount()).toBe(4)
  })

  it('AC-5.2 loads the next page by itself when the end of the list scrolls into view', async () => {
    // jsdom has no IntersectionObserver; this one reports the end of the list as visible right away.
    globalThis.IntersectionObserver = class {
      constructor(callback) { this.callback = callback }
      observe(target) { this.callback([{ isIntersecting: true, target }]) }
      disconnect() {}
    }
    renderSearch()
    expect(await screen.findByRole('heading', { name: 'CY 201 70' })).toBeInTheDocument()
    expect(fetchCatalogPage).toHaveBeenCalledTimes(2)
  })

  it('edge case: says when the term has no classes', async () => {
    fetchCatalogPage.mockResolvedValue(pageOf([], false))
    renderSearch()
    expect(await screen.findByText("SEMO's schedule has no Spring 2027 classes yet.")).toBeInTheDocument()
  })

  it('failure case: a list that fails to load offers Try again', async () => {
    fetchCatalogPage.mockResolvedValueOnce({ data: null, error: new Error('offline') })
    const { user } = renderSearch()
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load the class list.")

    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await classList()).toBeInTheDocument()
  })

  it('AC-5.6 failure case: a page that fails to load keeps the list and offers Try again', async () => {
    const { user } = renderSearch()
    await classList()
    fetchCatalogPage.mockResolvedValueOnce({ data: null, error: new Error('offline') })
    await user.click(screen.getByRole('button', { name: 'Show more classes' }))

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load more classes.")
    expect(cardCount()).toBe(3)
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'CY 201 70' })).toBeInTheDocument()
  })
})

describe('CatalogSearch: searching', () => {
  it('resets the results list to the top when search results load', async () => {
    const { user } = renderSearch()
    const list = await classList()
    const scrollContainer = list.parentElement
    scrollContainer.scrollTop = 420

    await search(user, 'ch')

    expect(scrollContainer.scrollTop).toBe(0)
  })

  it('AC-5.3 searches after two characters and goes back to the full list when cleared', async () => {
    const { user } = renderSearch()
    await classList()

    await user.type(screen.getByRole('searchbox'), 'c')
    expect(screen.getByRole('list', { name: 'Spring 2027 classes' })).toBeInTheDocument()

    await search(user, 's')
    expect(fetchCatalogPage).toHaveBeenLastCalledWith({ termCode: '202720', query: 'cs', offset: 0 })
    expect(screen.getByTestId('catalog-status')).toHaveTextContent('2 sections in 1 course')
    expect(screen.queryByRole('heading', { name: 'MA 223 01' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Clear search' }))
    expect(await screen.findByRole('heading', { name: 'MA 223 01' })).toBeInTheDocument()
  })

  it('edge case: says when nothing matches', async () => {
    fetchCatalogPage.mockImplementation(({ query }) => Promise.resolve(query ? pageOf([], false) : pageOf([CS155], false)))
    const { user } = renderSearch()
    await user.type(screen.getByRole('searchbox'), 'zz')
    expect(await screen.findByText('No Spring 2027 classes match “zz”.')).toBeInTheDocument()
  })

  it('failure case: search errors offer Try again', async () => {
    const { user } = renderSearch()
    await classList()
    fetchCatalogPage.mockResolvedValueOnce({ data: null, error: new Error('offline') })
    await user.type(screen.getByRole('searchbox'), 'cs')
    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't search the catalog.")

    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('list', { name: 'Search results' })).toBeInTheDocument()
  })
})

describe('CatalogSearch: adding sections', () => {
  it('adds a section and marks it added', async () => {
    const { user, onAddSection } = renderSearch()
    await classList()
    await user.click(screen.getByRole('button', { name: 'Add MA 223 section 01' }))

    expect(onAddSection).toHaveBeenCalledWith(MA223, MA223.sections[0])
    expect(card(3).getByText('Added')).toBeInTheDocument()
  })

  it('AC-5.5 edge case: a course already planned shows "In plan" instead of Add', async () => {
    renderSearch({ courses: [{ id: 'p', courseCode: 'CS155', credits: 3, meetings: [] }] })
    await classList()
    expect(card(1).getByText('In plan')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Add CS 155/ })).not.toBeInTheDocument()
  })

  it('AC-9.5 edge case: warns about an overlapping class and offers "Add anyway"', async () => {
    const planned = { id: 'p', courseCode: 'MA101', credits: 3, meetings: [{ id: 'x', days: '1', startTime: '09:30', endTime: '10:20', location: null, startDate: null, endDate: null }] }
    renderSearch({ courses: [planned] })
    await classList()
    expect(card(1).getByText(/Overlaps MA 101 \(Mon\)/)).toBeInTheDocument()
    expect(card(1).getByRole('button', { name: 'Add CS 155 section 01' })).toHaveTextContent('Add anyway')
    expect(card(2).getByRole('button', { name: 'Add CS 155 section 02' })).toHaveTextContent(/^Add$/)
  })

  it('failure case: shows a failed add on its card', async () => {
    const onAddSection = jest.fn(async () => ({ error: { code: '23505', message: 'planned_courses_semester_code_key' } }))
    const { user } = renderSearch({ onAddSection })
    await classList()
    await user.click(screen.getByRole('button', { name: 'Add CS 155 section 01' }))
    expect(await card(1).findByRole('alert')).toHaveTextContent('This course is already in this semester')
  })
})

describe('CatalogSearch: SEMO credit-hour limits (REQ-4)', () => {
  it('notes advisor approval on a section that takes the load past 18', async () => {
    renderSearch({ courses: coursesWorth(18) })
    await classList()
    expect(card(2).getByText(
      'Brings Spring 2027 to 20 credit hours. More than 18 credit hours needs advisor approval at SEMO.'
    )).toBeInTheDocument()
  })

  it('AC-8.6 refuses a section that takes the load past 20, without calling onAddSection', async () => {
    const { user, onAddSection } = renderSearch({ courses: coursesWorth(18) })
    await classList()
    await user.click(screen.getByRole('button', { name: 'Add CS 155 section 01' }))

    expect(onAddSection).not.toHaveBeenCalled()
    expect(card(1).getByRole('alert')).toHaveTextContent(
      'This would bring Spring 2027 to 21 credit hours. SEMO allows at most 20 in a fall or spring semester'
    )
  })

  it('edge case: no note at a normal load', async () => {
    renderSearch({ courses: coursesWorth(12) })
    await classList()
    expect(screen.queryByText(/needs advisor approval/)).not.toBeInTheDocument()
  })
})

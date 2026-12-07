// F7 Certification recommendations: the Certifications page's empty states. See docs/ACCEPTANCE.md.
import { describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import CertificationsPage from '../../../src/pages/CertificationsPage'
import { useAiKey } from '../../../src/hooks/useAiKey'
import { useRecommendations } from '../../../src/hooks/useRecommendations'
import { usePlannedCourses } from '../../../src/hooks/usePlannedCourses'
import { useSemesters } from '../../../src/hooks/useSemesters'
import { useTakenCourses } from '../../../src/hooks/useTakenCourses'

// The page's data comes from hooks; here they are stubs, so it can be tested without Supabase or the backend.
jest.mock('../../../src/hooks/useAiKey', () => ({ __esModule: true, useAiKey: jest.fn() }))
jest.mock('../../../src/hooks/useRecommendations', () => ({ __esModule: true, useRecommendations: jest.fn() }))
jest.mock('../../../src/hooks/usePlannedCourses', () => ({ __esModule: true, usePlannedCourses: jest.fn() }))
jest.mock('../../../src/hooks/useSemesters', () => ({ __esModule: true, useSemesters: jest.fn() }))
jest.mock('../../../src/hooks/useTakenCourses', () => ({ __esModule: true, useTakenCourses: jest.fn() }))
jest.mock('../../../src/hooks/useResearchSharing', () => ({
  __esModule: true,
  useResearchSharing: () => ({ value: false, status: 'ready', set: jest.fn() }),
}))
jest.mock('../../../src/hooks/useCertificationChat', () => ({ __esModule: true, useCertificationChat: () => ({ send: jest.fn() }) }))
// Children with their own behaviour are placeholders here.
jest.mock('../../../src/components/certifications/CertificationChat', () => ({ __esModule: true, default: () => null }))
jest.mock('../../../src/components/certifications/ResearchStatusCard', () => ({ __esModule: true, default: () => null }))

const SEMESTERS = [{ id: 's1', name: 'Fall 2026' }, { id: 's2', name: 'Spring 2027' }]
const PLANNED = [
  { courseCode: 'EN140', title: 'Rhetoric and Critical Thinking', semester: 's1' },
  { courseCode: 'MU180', title: 'Music Appreciation', semester: 's2' },
]
const TAKEN = [{ courseCode: 'HI101', title: 'World History' }]
const NO_MATCHES = ['EN140', 'MU180', 'HI101'].map(courseCode => ({ courseCode, courseTitle: '', status: 'done', results: [] }))

function renderPage({ rows = NO_MATCHES, researchStatus = 'ready', pending = 0, planned = PLANNED, taken = TAKEN } = {}) {
  useAiKey.mockReturnValue({ status: 'ready', hasKey: true, keyStatus: { provider: 'anthropic' }, reload: jest.fn() })
  useRecommendations.mockReturnValue({
    status: researchStatus, rows, pending, needsConfirmation: [], error: null,
    start: jest.fn(), reset: jest.fn(), refresh: jest.fn(), approve: jest.fn(),
  })
  usePlannedCourses.mockReturnValue({ status: 'ready', courses: planned })
  useSemesters.mockReturnValue({ status: 'ready', semesters: SEMESTERS })
  useTakenCourses.mockReturnValue({ status: 'ready', courses: taken, add: jest.fn(), remove: jest.fn() })
  render(<MemoryRouter><CertificationsPage /></MemoryRouter>)
}

describe('Certifications page empty states', () => {
  it('AC-7.11 courses that match no certification show an empty state, not cards', () => {
    renderPage()
    expect(screen.getByRole('heading', { name: 'No computer certifications matched yet' })).toBeInTheDocument()
    expect(screen.getByText('Please add a computer related course and try again.')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Recommended certifications' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Look up again/ })).not.toBeInTheDocument()
  })

  it('edge case: while research is still loading, the empty state is not shown yet', () => {
    renderPage({ rows: [], researchStatus: 'loading' })
    expect(screen.getByText(/Loading your recommendations/)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'No computer certifications matched yet' })).not.toBeInTheDocument()
  })

  it('failure case: with no courses at all, it asks for classes instead of saying nothing matched', () => {
    renderPage({ rows: [], planned: [], taken: [] })
    expect(screen.getByRole('heading', { name: 'Add classes to get recommendations' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'No computer certifications matched yet' })).not.toBeInTheDocument()
  })
})

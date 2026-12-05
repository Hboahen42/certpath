import { beforeEach, describe, expect, it, jest } from '@jest/globals'

const mockRpc = jest.fn()
const mockFrom = jest.fn()
const mockSelect = jest.fn()
const mockEq = jest.fn()
const mockIn = jest.fn()

jest.mock('../../src/lib/supabaseClient', () => ({
  __esModule: true,
  supabase: {
    rpc: (...args) => mockRpc(...args),
    from: (...args) => mockFrom(...args),
  },
}))

import { fetchCatalogPage } from '../../src/services/catalogService'

const section = id => ({
  id,
  crn: String(id).padStart(5, '0'),
  section: '01',
  credit_hours: 3,
  term_code: '202730',
  section_meetings: [],
})

const rows = [
  { id: 11, course_code: 'AV001', title: 'Flight Lab Scheduling', course_sections: [section(101)] },
  { id: 22, course_code: 'CH101', title: 'Chemistry I', course_sections: [section(102)] },
]

describe('fetchCatalogPage', () => {
  beforeEach(() => {
    mockRpc.mockReset()
    mockFrom.mockReset()
    mockSelect.mockReset()
    mockEq.mockReset()
    mockIn.mockReset()
    mockFrom.mockReturnValue({ select: mockSelect })
    mockSelect.mockReturnValue({ eq: mockEq })
    mockEq.mockReturnValue({ in: mockIn })
    mockIn.mockResolvedValue({ data: rows, error: null })
  })

  it('uses database-ranked ids for paging and preserves that order in the nested results', async () => {
    mockRpc.mockResolvedValue({
      data: [
        { course_id: 11, search_position: 2 },
        { course_id: 22, search_position: 1 },
        { course_id: 33, search_position: 3 },
      ],
      error: null,
    })

    await expect(fetchCatalogPage({ termCode: '202730', query: 'CH', offset: 0, limit: 2 }))
      .resolves.toEqual({
        data: {
          courses: [
            { courseCode: 'CH101', title: 'Chemistry I', sections: [{ sectionId: 102, crn: '00102', section: '01', credits: 3, meetings: [] }] },
            { courseCode: 'AV001', title: 'Flight Lab Scheduling', sections: [{ sectionId: 101, crn: '00101', section: '01', credits: 3, meetings: [] }] },
          ],
          hasMore: true,
        },
        error: null,
      })

    expect(mockRpc).toHaveBeenCalledWith('search_catalog_course_ids', {
      p_term_code: '202730',
      p_query: 'CH',
      p_offset: 0,
      p_limit: 3,
    })
    expect(mockIn).toHaveBeenCalledWith('id', [22, 11])
  })

  it('does not fetch nested course data when the ranked query fails', async () => {
    const error = new Error('offline')
    mockRpc.mockResolvedValue({ data: null, error })

    await expect(fetchCatalogPage({ termCode: '202730', query: 'CH' }))
      .resolves.toEqual({ data: null, error })
    expect(mockFrom).not.toHaveBeenCalled()
  })
})

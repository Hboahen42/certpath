import { describe, expect, it } from '@jest/globals'
import { DRAG_THRESHOLD, exceedsDragThreshold } from '../../src/hooks/useDragToScroll'

describe('exceedsDragThreshold', () => {
  it('treats a clear horizontal or vertical move as a drag', () => {
    expect(exceedsDragThreshold(-40, 0)).toBe(true)
    expect(exceedsDragThreshold(0, 25)).toBe(true)
  })

  it('edge case: starts exactly at the threshold, measured diagonally', () => {
    expect(DRAG_THRESHOLD).toBe(5)
    expect(exceedsDragThreshold(3, 4)).toBe(true) // 3-4-5 triangle
    expect(exceedsDragThreshold(3, 3.9)).toBe(false)
  })

  it('AC-4.6 failure case: a jittery click is not a drag', () => {
    expect(exceedsDragThreshold(0, 0)).toBe(false)
    expect(exceedsDragThreshold(2, -2)).toBe(false)
    expect(exceedsDragThreshold(-4, 0)).toBe(false)
  })
})


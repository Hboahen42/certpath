import { describe, expect, it } from '@jest/globals'
import { compactLineBudget } from '../../../src/components/calendar/compactLayout'

describe('compactLineBudget', () => {
  it('gives a tall block a 3-line label, the time and the location', () => {
    // 1h15 at 64px/hour = 80px → 5 lines
    expect(compactLineBudget(80, true)).toEqual({ labelLines: 3, timeLines: 1, locationLines: 1 })
  })

  it('shortens the label but keeps the time when the block is short', () => {
    // 50 min ≈ 53px → 3 lines: "CS / 49…" then the time, no location
    expect(compactLineBudget(53.3, true)).toEqual({ labelLines: 2, timeLines: 1, locationLines: 0 })
  })

  it('skips the location line when the meeting has no location', () => {
    expect(compactLineBudget(120, false)).toEqual({ labelLines: 3, timeLines: 1, locationLines: 0 })
  })

  it('always keeps one label line, even for a block too short to fit any text', () => {
    expect(compactLineBudget(10, true)).toEqual({ labelLines: 1, timeLines: 0, locationLines: 0 })
    expect(compactLineBudget(0, false)).toEqual({ labelLines: 1, timeLines: 0, locationLines: 0 })
  })
})

import { describe, expect, it } from '@jest/globals'
import { compactLineBudget, regularLineBudget } from '../../../src/components/calendar/compactLayout'

describe('compactLineBudget', () => {
  it('fits the course label, time and location in a tall block', () => {
    expect(compactLineBudget(80, true, true)).toEqual({ labelLines: 3, timeLines: 1, locationLines: 1 })
  })

  it('prioritizes location over time in a short block', () => {
    expect(compactLineBudget(53.3, true, true)).toEqual({ labelLines: 2, timeLines: 0, locationLines: 1 })
  })

  it('uses the available line for time when there is no location', () => {
    expect(compactLineBudget(80, true, false)).toEqual({ labelLines: 3, timeLines: 1, locationLines: 0 })
  })

  it('always keeps one label line, even for a block too short to fit any text', () => {
    expect(compactLineBudget(10, true, true)).toEqual({ labelLines: 1, timeLines: 0, locationLines: 0 })
    expect(compactLineBudget(0, false, false)).toEqual({ labelLines: 1, timeLines: 0, locationLines: 0 })
  })
})

describe('regularLineBudget', () => {
  it('fits time and location beneath the course label in a 50-minute block', () => {
    expect(regularLineBudget(53.3, true, true)).toEqual({ timeLines: 1, locationLines: 1 })
  })

  it('prioritizes location when only one detail line fits', () => {
    expect(regularLineBudget(42, true, true)).toEqual({ timeLines: 0, locationLines: 1 })
  })

  it('uses the available detail line for time when there is no location', () => {
    expect(regularLineBudget(42, true, false)).toEqual({ timeLines: 1, locationLines: 0 })
  })

  it('does not render details when the event is too short', () => {
    expect(regularLineBudget(20, true, true)).toEqual({ timeLines: 0, locationLines: 0 })
  })
})

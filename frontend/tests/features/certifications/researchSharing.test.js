import { describe, expect, it } from '@jest/globals'
import {
  SHARING_OFF_TEXT,
  SHARING_ON_POINTS,
  SHARING_PRIVACY_POINTS,
  sharingSummary,
} from '../../../src/features/certifications/researchSharing'

describe('sharingSummary', () => {
  it('describes on and off', () => {
    expect(sharingSummary(true)).toMatch(/^On:/)
    expect(sharingSummary(false)).toMatch(/^Off:/)
  })

  it('treats "not chosen yet" as off (edge)', () => {
    expect(sharingSummary(null)).toMatch(/^Not shared yet/)
  })

  it('treats anything unexpected as off (failure)', () => {
    expect(sharingSummary('yes')).toMatch(/^Not shared yet/)
    expect(sharingSummary(undefined)).toMatch(/^Not shared yet/)
  })
})

describe('sharing wording', () => {
  it('explains how opting in reuses and contributes course research', () => {
    const optInCopy = SHARING_ON_POINTS.join(' ')
    expect(optInCopy).toMatch(/same SEMO catalog course/)
    expect(optInCopy).toMatch(/reuse another student/)
    expect(optInCopy).toMatch(/your research help others/)
    expect(optInCopy).toMatch(/duplicate API costs/)
  })

  it('says what opting out means and what is never shared', () => {
    expect(SHARING_OFF_TEXT).toMatch(/won't check or add to the shared pool/)
    expect(SHARING_OFF_TEXT).toMatch(/your API key/)
    expect(SHARING_OFF_TEXT).toMatch(/private to you/)
    expect(SHARING_PRIVACY_POINTS.join(' ')).toMatch(/We never share your name, email/)
  })
})

import { describe, expect, it } from '@jest/globals'
import {
  SHARING_OFF_TEXT,
  SHARING_PRIVACY_POINTS,
  sharingSummary,
} from '../../../src/features/certifications/researchSharing'

describe('sharingSummary', () => {
  it('describes on and off', () => {
    expect(sharingSummary(true)).toMatch(/^On:/)
    expect(sharingSummary(false)).toMatch(/^Off:/)
  })

  it('treats "not chosen yet" as off (edge)', () => {
    expect(sharingSummary(null)).toMatch(/^Off until you choose/)
  })

  it('treats anything unexpected as off (failure)', () => {
    expect(sharingSummary('yes')).toMatch(/^Off until you choose/)
    expect(sharingSummary(undefined)).toMatch(/^Off until you choose/)
  })
})

describe('sharing wording', () => {
  it('says what opting out means and what is never shared', () => {
    expect(SHARING_OFF_TEXT).toMatch(/won't be added to the shared pool/)
    expect(SHARING_OFF_TEXT).toMatch(/won't get results from it/)
    expect(SHARING_OFF_TEXT).toMatch(/shown only to you/)
    expect(SHARING_PRIVACY_POINTS.join(' ')).toMatch(/Never shared: your name, email/)
  })
})

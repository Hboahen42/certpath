import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AiSettings from '../../../src/components/settings/AiSettings'
import { useAiKey } from '../../../src/hooks/useAiKey'
import { useRecommendations } from '../../../src/hooks/useRecommendations'
import { useResearchSharing } from '../../../src/hooks/useResearchSharing'

jest.mock('../../../src/hooks/useAiKey', () => ({ useAiKey: jest.fn() }))
jest.mock('../../../src/hooks/useRecommendations', () => ({ useRecommendations: jest.fn() }))
jest.mock('../../../src/hooks/useResearchSharing', () => ({ useResearchSharing: jest.fn() }))

describe('AI settings loading failures', () => {
  const reload = jest.fn()

  beforeEach(() => {
    reload.mockReset()
    useAiKey.mockReturnValue({ status: 'error', error: { kind: 'network' }, reload })
    useRecommendations.mockReturnValue({ refresh: jest.fn() })
    useResearchSharing.mockReturnValue({ value: false, status: 'ready', set: jest.fn() })
  })

  it('explains that the key could not be checked and offers a retry', async () => {
    const user = userEvent.setup()
    render(<AiSettings />)

    expect(screen.getByRole('alert')).toHaveTextContent(
      "We couldn't check your AI settings. We can't reach CertPath right now. Check your connection and try again. We haven't made any changes."
    )
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(reload).toHaveBeenCalledTimes(1)
  })
})

import { describe, expect, it, jest } from '@jest/globals'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AiSettingsPanel from '../../../src/components/settings/AiSettingsPanel'

// A made-up key: the panel only hands it to onSave (mocked here); no provider is ever called.
const FAKE_KEY = 'sk-test-not-a-real-key-7Q2x'
const savedClaude = { provider: 'anthropic', keyHint: '7Q2x', verifiedAt: '2026-12-02T15:00:00Z' }

function renderSettings(props = {}) {
  const handlers = {
    onSave: jest.fn(async () => ({ error: null })),
    onRemove: jest.fn(async () => ({ error: null })),
    ...Object.fromEntries(Object.entries(props).filter(([key]) => key.startsWith('on'))),
  }
  const user = userEvent.setup()
  render(<AiSettingsPanel keyStatus={{ provider: null }} {...props} {...handlers} />)
  return { user, ...handlers }
}

const keyInput = () => screen.getByLabelText(/API key$/)
const saveButton = () => screen.getByRole('button', { name: 'Save key' })

describe('AiSettingsPanel: saving a key (expected use)', () => {
  it('starts with Claude chosen and an empty, hidden key field', () => {
    renderSettings()
    expect(screen.getByText(/Use your own API key/)).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Claude/ })).toBeChecked()
    expect(screen.getByText(/course codes, titles, and the questions you type/)).toBeInTheDocument()
    expect(keyInput()).toHaveAccessibleName('Claude API key')
    expect(keyInput()).toHaveAttribute('type', 'password')
    expect(keyInput()).toHaveValue('')
    expect(saveButton()).toBeDisabled()
    expect(screen.getByRole('link', { name: 'Open the Anthropic Console' })).toHaveAttribute('href', 'https://platform.claude.com/')
  })

  it('AC-6.1 saves the trimmed key for the chosen provider, then clears the field', async () => {
    const { user, onSave } = renderSettings()
    await user.click(screen.getByRole('radio', { name: /ChatGPT/ }))
    expect(keyInput()).toHaveAccessibleName('ChatGPT API key')
    expect(screen.getByRole('link', { name: 'Open the OpenAI platform' })).toHaveAttribute('href', 'https://platform.openai.com/')

    await user.type(keyInput(), `  ${FAKE_KEY}  `)
    await user.click(saveButton())

    expect(onSave).toHaveBeenCalledWith('openai', FAKE_KEY)
    expect(await screen.findByRole('status')).toHaveTextContent('Your ChatGPT key works and is saved.')
    expect(keyInput()).toHaveValue('')
  })

  it('AC-6.3 shows a saved key only by its last characters, with Replace', async () => {
    const { user } = renderSettings({ keyStatus: savedClaude })
    expect(within(screen.getByRole('radio', { name: /Claude/ }).closest('label')).getByText('Connected')).toBeInTheDocument()
    expect(within(screen.getByRole('radio', { name: /ChatGPT/ }).closest('label')).getByText('Not connected')).toBeInTheDocument()
    expect(screen.getByText('Saved key ending in ••7Q2x')).toBeInTheDocument()
    expect(screen.getByText(/Key worked when checked on Dec 2, 2026/)).toBeInTheDocument()
    expect(screen.queryByLabelText(/API key$/)).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Replace' }))
    expect(keyInput()).toHaveValue('') // the old key is never filled back in
  })

  it('edge case: picking the other provider says saving replaces the current key', async () => {
    const { user } = renderSettings({ keyStatus: savedClaude })
    await user.click(screen.getByRole('radio', { name: /ChatGPT/ }))
    expect(keyInput()).toHaveAccessibleDescription(/Saving replaces your Claude key\./)
  })

  it('edge case: a typed key is dropped when switching provider', async () => {
    const { user } = renderSettings()
    await user.type(keyInput(), FAKE_KEY)
    await user.click(screen.getByRole('radio', { name: /ChatGPT/ }))
    expect(keyInput()).toHaveValue('')
  })

  it('edge case: a key of only spaces cannot be saved', async () => {
    const { user, onSave } = renderSettings()
    await user.type(keyInput(), '   ')
    expect(saveButton()).toBeDisabled()
    await user.keyboard('{Enter}')
    expect(onSave).not.toHaveBeenCalled()
  })
})

describe('AiSettingsPanel: failures', () => {
  it('AC-6.2 shows a friendly message for a rejected key and keeps what was typed', async () => {
    const onSave = jest.fn(async () => ({ error: { kind: 'invalid_key' } }))
    const { user } = renderSettings({ onSave })
    await user.type(keyInput(), FAKE_KEY)
    await user.click(saveButton())

    expect(await screen.findByRole('alert')).toHaveTextContent("That key didn't work. Check it was copied in full, or create a new one.")
    expect(keyInput()).toHaveValue(FAKE_KEY)
    expect(screen.queryByText(FAKE_KEY)).not.toBeInTheDocument() // never shown as text
  })

  it('uses a general message for unknown errors', async () => {
    const onSave = jest.fn(async () => ({ error: { kind: 'something_new' } }))
    const { user } = renderSettings({ onSave })
    await user.type(keyInput(), FAKE_KEY)
    await user.click(saveButton())
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong. Please try again.')
  })
})

describe('AiSettingsPanel: removing a key', () => {
  it('AC-6.7 asks first, then removes', async () => {
    const { user, onRemove } = renderSettings({ keyStatus: savedClaude })
    await user.click(screen.getByRole('button', { name: 'Remove key' }))

    const confirm = screen.getByRole('dialog', { name: 'Remove your Claude key?' })
    expect(onRemove).not.toHaveBeenCalled()
    await user.click(within(confirm).getByRole('button', { name: 'Remove key' }))
    expect(onRemove).toHaveBeenCalledTimes(1)
  })

  it('failure case: cancelling keeps the key; a failed removal says why', async () => {
    const onRemove = jest.fn(async () => ({ error: { kind: 'network' } }))
    const { user } = renderSettings({ keyStatus: savedClaude, onRemove })
    await user.click(screen.getByRole('button', { name: 'Remove key' }))
    await user.click(within(screen.getByRole('dialog', { name: 'Remove your Claude key?' })).getByRole('button', { name: 'Cancel' }))
    expect(onRemove).not.toHaveBeenCalled()

    await user.click(screen.getAllByRole('button', { name: 'Remove key' })[0])
    await user.click(within(screen.getByRole('dialog', { name: 'Remove your Claude key?' })).getByRole('button', { name: 'Remove key' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("We can't reach CertPath right now.")
  })
})

describe('AiSettingsPanel: shared course results', () => {
  it('turns sharing on with its switch without submitting the key form', async () => {
    const onSharingChange = jest.fn(async () => ({ error: null }))
    const { user, onSave } = renderSettings({ sharing: { value: false, status: 'ready' }, onSharingChange })
    const toggle = screen.getByRole('switch', { name: 'Shared course research' })
    expect(toggle).toHaveAttribute('aria-checked', 'false')

    await user.click(toggle)
    expect(onSharingChange).toHaveBeenCalledWith(true)
    expect(onSave).not.toHaveBeenCalled()
  })

  it('edge case: the switch is disabled until the setting has loaded', () => {
    renderSettings({ sharing: { value: null, status: 'loading' }, onSharingChange: jest.fn() })
    expect(screen.getByRole('switch', { name: 'Shared course research' })).toBeDisabled()
  })
})

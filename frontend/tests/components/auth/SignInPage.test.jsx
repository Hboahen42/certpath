import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import SignInPage from '../../../src/pages/SignInPage'
import ForgotPasswordPage from '../../../src/pages/ForgotPasswordPage'
import { requestPasswordReset, signInWithPassword } from '../../../src/services/authService'
import { useProviderSignIn } from '../../../src/hooks/useProviderSignIn'

// Supabase (authService) and the provider list (read from Vite's import.meta.env) are replaced; the pages,
// validation and error wording run for real. No real account is used.
jest.mock('../../../src/services/authService', () => ({
  __esModule: true,
  signInWithPassword: jest.fn(),
  requestPasswordReset: jest.fn(),
}))
jest.mock('../../../src/hooks/useProviderSignIn', () => ({
  __esModule: true,
  useProviderSignIn: jest.fn(),
}))

const startProvider = jest.fn()
const PASSWORD = 'correct horse battery staple'

// Where the app ended up, for checking redirects.
function Landing({ name }) {
  const location = useLocation()
  return <p>{name} page{location.state?.email ? ` (email: ${location.state.email})` : ''}</p>
}

function renderAt(entry) {
  const user = userEvent.setup()
  render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/sign-in" element={<SignInPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/" element={<Landing name="Schedule" />} />
        <Route path="/certifications" element={<Landing name="Certifications" />} />
        <Route path="/welcome" element={<Landing name="Welcome" />} />
        <Route path="/get-started" element={<Landing name="Get started" />} />
      </Routes>
    </MemoryRouter>
  )
  return user
}

const email = () => screen.getByLabelText('Email')
const password = () => screen.getByLabelText('Password')

beforeEach(() => {
  signInWithPassword.mockReset()
  signInWithPassword.mockResolvedValue({ error: null })
  requestPasswordReset.mockReset()
  requestPasswordReset.mockResolvedValue({ error: null })
  startProvider.mockReset()
  useProviderSignIn.mockReturnValue({
    providers: [{ id: 'google', label: 'Continue with Google' }],
    pendingId: null,
    error: null,
    start: startProvider,
  })
  window.localStorage.clear()
  window.sessionStorage.clear()
})

describe('SignInPage: expected use', () => {
  it('AC-1.1 signs in with email and password and opens the Schedule page', async () => {
    const user = renderAt('/sign-in')
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    await user.type(email(), 'student@semo.edu')
    await user.type(password(), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(signInWithPassword).toHaveBeenCalledWith({ email: 'student@semo.edu', password: PASSWORD })
    expect(await screen.findByText('Schedule page')).toBeInTheDocument()
  })

  it('returns to the page that asked for sign-in', async () => {
    const user = renderAt({ pathname: '/sign-in', state: { from: '/certifications' } })
    await user.type(email(), 'student@semo.edu')
    await user.type(password(), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Certifications page')).toBeInTheDocument()
  })

  it('AC-1.3 edge case: never follows a return address to another site', async () => {
    const user = renderAt({ pathname: '/sign-in', state: { from: '//evil.example.com' } })
    await user.type(email(), 'student@semo.edu')
    await user.type(password(), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Schedule page')).toBeInTheDocument()
  })

  it('starts Google sign-in from its button', async () => {
    const user = renderAt('/sign-in')
    await user.click(screen.getByRole('button', { name: 'Continue with Google' }))
    expect(startProvider).toHaveBeenCalledWith('google')
    expect(signInWithPassword).not.toHaveBeenCalled()
  })

  it('AC-1.8 the eye button appears once I type, shows and hides the password, and goes away when emptied', async () => {
    const user = renderAt('/sign-in')
    expect(screen.queryByRole('button', { name: 'Show password' })).not.toBeInTheDocument()

    await user.type(password(), 'secret')
    const toggle = screen.getByRole('button', { name: 'Show password' })
    expect(password()).toHaveAttribute('type', 'password')
    await user.click(toggle)
    expect(password()).toHaveAttribute('type', 'text')
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await user.click(toggle)
    expect(password()).toHaveAttribute('type', 'password')

    // Edge case: emptying the field hides the button, and the next password typed starts out masked.
    await user.click(toggle)
    await user.clear(password())
    expect(screen.queryByRole('button', { name: 'Show password' })).not.toBeInTheDocument()
    await user.type(password(), 'x')
    expect(password()).toHaveAttribute('type', 'password')
  })

  it('edge case: keeps an email and a notice passed from another screen', () => {
    renderAt({ pathname: '/sign-in', state: { email: 'student@semo.edu', notice: { tone: 'success', text: 'Password updated. Sign in with your new password.' } } })
    expect(email()).toHaveValue('student@semo.edu')
    expect(screen.getByRole('status')).toHaveTextContent('Password updated. Sign in with your new password.')
  })
})

describe('SignInPage: failures', () => {
  it('checks the fields before sending anything and focuses the first problem', async () => {
    const user = renderAt('/sign-in')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(signInWithPassword).not.toHaveBeenCalled()
    expect(email()).toHaveFocus()
    expect(email()).toBeInvalid()
    expect(email()).toHaveAccessibleDescription('Enter your email.')
    expect(password()).toHaveAccessibleDescription('Enter your password.')

    await user.type(email(), 'not-an-email')
    // The app's own error clears while typing (the browser's built-in email check would still fail here).
    expect(email()).toHaveAttribute('aria-invalid', 'false')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(email()).toHaveAccessibleDescription('Enter a valid email address.')
  })

  it('AC-1.2 wrong password: one message for both fields, the password is cleared and focused, the email kept', async () => {
    signInWithPassword.mockResolvedValue({ error: { code: 'invalid_credentials', status: 400, message: 'Invalid login credentials' } })
    const user = renderAt('/sign-in')
    await user.type(email(), 'student@semo.edu')
    await user.type(password(), 'wrong password')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Email or password is incorrect.')
    expect(password()).toHaveValue('')
    expect(password()).toHaveFocus()
    expect(email()).toHaveValue('student@semo.edu')
    expect(screen.queryByText('Schedule page')).not.toBeInTheDocument()
  })

  it('says when the server cannot be reached', async () => {
    signInWithPassword.mockResolvedValue({ error: new TypeError('Failed to fetch') })
    const user = renderAt('/sign-in')
    await user.type(email(), 'student@semo.edu')
    await user.type(password(), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach CertPath right now. Check your connection and try again.")
  })
})

describe('ForgotPasswordPage', () => {
  it('carries the typed email over from sign-in and sends a reset link', async () => {
    const user = renderAt('/sign-in')
    await user.type(email(), 'Student@SEMO.edu')
    await user.click(screen.getByRole('link', { name: 'Forgot password?' }))

    expect(screen.getByRole('heading', { name: 'Reset your password' })).toBeInTheDocument()
    expect(email()).toHaveValue('Student@SEMO.edu')
    await user.click(screen.getByRole('button', { name: 'Send reset link' }))

    expect(requestPasswordReset).toHaveBeenCalledWith('Student@SEMO.edu')
    expect(await screen.findByRole('heading', { name: 'Check your inbox' })).toBeInTheDocument()
    expect(screen.getByText('student@semo.edu')).toBeInTheDocument() // normalized
  })

  it('AC-1.4 gives the same reply when no account exists, so it never reveals who has one', async () => {
    requestPasswordReset.mockResolvedValue({ error: { code: 'user_not_found', status: 400, message: 'User not found' } })
    const user = renderAt('/forgot-password')
    await user.type(email(), 'nobody@semo.edu')
    await user.click(screen.getByRole('button', { name: 'Send reset link' }))

    expect(await screen.findByRole('heading', { name: 'Check your inbox' })).toBeInTheDocument()
    expect(screen.getByText(/If an account exists for/)).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('failure cases: a bad email is caught first; rate limits are shown', async () => {
    requestPasswordReset.mockResolvedValue({ error: { code: 'over_email_send_rate_limit', status: 429 } })
    const user = renderAt('/forgot-password')
    await user.click(screen.getByRole('button', { name: 'Send reset link' }))
    expect(requestPasswordReset).not.toHaveBeenCalled()
    expect(email()).toHaveAccessibleDescription('Enter your email.')

    await user.type(email(), 'student@semo.edu')
    await user.click(screen.getByRole('button', { name: 'Send reset link' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("We've sent a lot of emails to this address.")
    expect(screen.queryByRole('heading', { name: 'Check your inbox' })).not.toBeInTheDocument()
  })

  it('goes back to sign in with the email filled in', async () => {
    const user = renderAt('/forgot-password')
    await user.type(email(), 'student@semo.edu')
    await user.click(screen.getByRole('button', { name: 'Send reset link' }))
    await user.click(await screen.findByRole('button', { name: 'Back to sign in' }))
    expect(screen.getByRole('heading', { name: 'Welcome back' })).toBeInTheDocument()
    expect(email()).toHaveValue('student@semo.edu')
  })
})

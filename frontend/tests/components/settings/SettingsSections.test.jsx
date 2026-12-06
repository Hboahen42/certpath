// F12 Settings: the sections of the Settings page. See docs/ACCEPTANCE.md.
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { AuthContext } from '../../../src/features/auth/AuthContext'
import AccountSettings from '../../../src/components/settings/AccountSettings'
import DeleteAccount from '../../../src/components/settings/DeleteAccount'
import ProfileSettings from '../../../src/components/settings/ProfileSettings'
import { AppearanceSettings, CalendarSettings } from '../../../src/components/settings/PreferenceSettings'
import { signOut, signOutLocally, updatePassword } from '../../../src/services/authService'
import { deleteAccount } from '../../../src/services/accountService'
import { saveProfile } from '../../../src/services/profileService'

// Supabase-backed services are replaced; the components and their rules run for real.
jest.mock('../../../src/services/authService', () => ({
  __esModule: true,
  signOut: jest.fn(),
  signOutLocally: jest.fn(),
  updatePassword: jest.fn(),
}))
jest.mock('../../../src/services/accountService', () => ({ __esModule: true, deleteAccount: jest.fn() }))
jest.mock('../../../src/services/profileService', () => ({ __esModule: true, saveProfile: jest.fn() }))

const emailUser = { id: 'user-1', email: 'student@semo.edu', app_metadata: { providers: ['email'] } }
const googleUser = { id: 'user-2', email: 'student@gmail.com', app_metadata: { providers: ['google'] } }
// The app's profile shape (AuthProvider maps the database row to camelCase).
const PROFILE = { firstName: 'Ada', school: 'Southeast Missouri State University', major: 'Computer Science', careerGoal: 'security' }
const NEW_PASSWORD = 'A much longer password 7!'

function Landing() {
  return <p>{useLocation().pathname} page</p>
}

function renderWithAuth(ui, { user = emailUser, profile = PROFILE, applyProfile = jest.fn() } = {}) {
  const auth = { user, profile, applyProfile, firstName: profile?.firstName ?? null }
  const userEvents = userEvent.setup()
  render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={['/settings']}>
        <Routes>
          <Route path="/settings" element={ui} />
          <Route path="/welcome" element={<Landing />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  )
  return { user: userEvents, applyProfile }
}

beforeEach(() => {
  for (const mock of [signOut, signOutLocally, updatePassword, deleteAccount, saveProfile]) mock.mockReset()
  signOut.mockResolvedValue({ error: null })
  signOutLocally.mockResolvedValue({ error: null })
  updatePassword.mockResolvedValue({ data: {}, error: null })
  deleteAccount.mockResolvedValue({ data: null, error: null })
  saveProfile.mockImplementation(async (_id, row) => ({ data: { ...PROFILE, ...row }, error: null }))
  window.localStorage.clear()
})

afterEach(() => {
  delete document.documentElement.dataset.theme
})

describe('Profile', () => {
  it('keeps career-goal choices selectable in the compact two-column layout', async () => {
    const { user } = renderWithAuth(<ProfileSettings />)
    const goals = screen.getByRole('radiogroup', { name: 'Career goal' })
    const cybersecurity = screen.getByRole('radio', { name: /Cybersecurity/ })

    expect(goals).toHaveClass('grid', 'grid-cols-2')
    await user.click(cybersecurity)
    expect(cybersecurity).toBeChecked()
  })

  it('AC-12.1 saves profile changes to the account', async () => {
    const { user, applyProfile } = renderWithAuth(<ProfileSettings />)
    const name = screen.getByLabelText(/first name/i)
    expect(name).toHaveValue('Ada')
    await user.clear(name)
    await user.type(name, 'Grace')
    await user.click(screen.getByRole('button', { name: 'Save profile' }))

    expect(saveProfile).toHaveBeenCalledWith('user-1', expect.objectContaining({ first_name: 'Grace' }))
    expect(applyProfile).toHaveBeenCalledWith(expect.objectContaining({ first_name: 'Grace' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Profile saved.')
  })

  it('failure case: an empty name is caught and a failed save keeps the form', async () => {
    saveProfile.mockResolvedValue({ data: null, error: new Error('offline') })
    const { user } = renderWithAuth(<ProfileSettings />)
    const name = screen.getByLabelText(/first name/i)
    await user.clear(name)
    await user.click(screen.getByRole('button', { name: 'Save profile' }))
    expect(saveProfile).not.toHaveBeenCalled()
    expect(name).toHaveFocus()

    await user.type(name, 'Grace')
    await user.click(screen.getByRole('button', { name: 'Save profile' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't save your changes.")
    expect(name).toHaveValue('Grace')
  })
})

describe('Account', () => {
  it('AC-12.2 changes the password after checking the new one', async () => {
    const { user } = renderWithAuth(<AccountSettings />)
    expect(screen.getByText('student@semo.edu')).toBeInTheDocument()
    expect(screen.getByText('Email and password')).toBeInTheDocument()
    const password = screen.getByLabelText('New password')
    const confirm = screen.getByLabelText('Confirm new password')

    await user.type(password, 'short')
    await user.click(screen.getByRole('button', { name: 'Update password' }))
    expect(password).toHaveAccessibleDescription('Use at least 8 characters.')

    await user.clear(password)
    await user.type(password, 'longenough')
    await user.click(screen.getByRole('button', { name: 'Update password' }))
    expect(password).toHaveAccessibleDescription('Add an uppercase letter, a number and a symbol (like ! or #).')

    await user.clear(password)
    await user.type(password, NEW_PASSWORD)
    await user.type(confirm, 'something else')
    await user.click(screen.getByRole('button', { name: 'Update password' }))
    expect(confirm).toHaveAccessibleDescription("Passwords don't match.")
    expect(updatePassword).not.toHaveBeenCalled()

    await user.clear(confirm)
    await user.type(confirm, NEW_PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Update password' }))
    expect(updatePassword).toHaveBeenCalledWith(NEW_PASSWORD)
    expect(await screen.findByRole('status')).toHaveTextContent('Password updated.')
    expect(password).toHaveValue('')
  })

  it('AC-1.8 each password box gets an eye button once something is typed', async () => {
    const { user } = renderWithAuth(<AccountSettings />)
    const password = screen.getByLabelText('New password')
    expect(password).toHaveAccessibleDescription('At least 8 characters, with uppercase and lowercase letters, a number and a symbol (like ! or #).')
    expect(screen.queryByRole('button', { name: 'Show password' })).not.toBeInTheDocument()

    await user.type(password, NEW_PASSWORD)
    const [toggle] = screen.getAllByRole('button', { name: 'Show password' })
    expect(screen.getAllByRole('button', { name: 'Show password' })).toHaveLength(1) // confirm box is still empty
    expect(toggle).toHaveAttribute('aria-controls', 'settings-password')
    await user.click(toggle)
    expect(password).toHaveAttribute('type', 'text')
    expect(screen.getByLabelText('Confirm new password')).toHaveAttribute('type', 'password')

    await user.type(screen.getByLabelText('Confirm new password'), 'a')
    expect(screen.getAllByRole('button', { name: 'Show password' })).toHaveLength(2)
  })

  it('failure case: the server refusing the new password says why', async () => {
    updatePassword.mockResolvedValue({ data: null, error: { code: 'same_password', status: 422 } })
    const { user } = renderWithAuth(<AccountSettings />)
    await user.type(screen.getByLabelText('New password'), NEW_PASSWORD)
    await user.type(screen.getByLabelText('Confirm new password'), NEW_PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Update password' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Your new password must be different from the old one.')
  })

  it('edge case: a Google account has no password to change here', () => {
    renderWithAuth(<AccountSettings />, { user: googleUser })
    expect(screen.getByText('Google')).toBeInTheDocument()
    expect(screen.queryByLabelText('New password')).not.toBeInTheDocument()
    expect(screen.getByText(/update it in your Google account/)).toBeInTheDocument()
  })

  it('signs out and returns to Welcome', async () => {
    const { user } = renderWithAuth(<AccountSettings />)
    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(signOut).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('/welcome page')).toBeInTheDocument()
  })
})

describe('Delete account', () => {
  async function openSheet(user) {
    await user.click(screen.getByRole('button', { name: 'Delete account' }))
    return screen.getByRole('dialog', { name: 'Delete your account?' })
  }

  it('AC-12.9 deletes only after DELETE is typed, then signs out on this device and opens Welcome', async () => {
    const { user } = renderWithAuth(<DeleteAccount />)
    const dialog = await openSheet(user)
    expect(dialog).toHaveTextContent('Your semesters and planned classes')
    const confirmButton = screen.getAllByRole('button', { name: 'Delete account' }).at(-1)
    expect(confirmButton).toBeDisabled()

    await user.type(screen.getByLabelText('Type DELETE to confirm'), 'delet')
    expect(confirmButton).toBeDisabled()
    await user.type(screen.getByLabelText('Type DELETE to confirm'), 'e')
    await user.click(confirmButton)

    expect(deleteAccount).toHaveBeenCalledTimes(1)
    expect(signOutLocally).toHaveBeenCalledTimes(1)
    expect(await screen.findByText('/welcome page')).toBeInTheDocument()
  })

  it('failure case: a failed deletion keeps the student signed in and says nothing was deleted', async () => {
    deleteAccount.mockResolvedValue({ data: null, error: { kind: 'account_deletion_unavailable', status: 503 } })
    const { user } = renderWithAuth(<DeleteAccount />)
    await openSheet(user)
    await user.type(screen.getByLabelText('Type DELETE to confirm'), 'DELETE')
    await user.click(screen.getAllByRole('button', { name: 'Delete account' }).at(-1))

    expect(await screen.findByRole('alert')).toHaveTextContent("isn't set up on this server yet, so nothing was deleted")
    expect(signOutLocally).not.toHaveBeenCalled()
    expect(screen.queryByText('/welcome page')).not.toBeInTheDocument()
  })

  it('edge case: Cancel closes the sheet without deleting', async () => {
    const { user } = renderWithAuth(<DeleteAccount />)
    await openSheet(user)
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(deleteAccount).not.toHaveBeenCalled()
  })
})

describe('Calendar and appearance (saved on this device)', () => {
  it('AC-12.4 the full-day and conflict switches are saved on this device', async () => {
    const { user } = renderWithAuth(<CalendarSettings />)
    const fullDay = screen.getByRole('switch', { name: 'Show the full day' })
    const conflicts = screen.getByRole('switch', { name: 'Highlight conflicts' })
    expect(fullDay).toHaveAttribute('aria-checked', 'false')
    expect(conflicts).toHaveAttribute('aria-checked', 'true')

    await user.click(fullDay)
    await user.click(conflicts)
    expect(window.localStorage.getItem('certpath.calendar.fullDay')).toBe('on')
    expect(window.localStorage.getItem('certpath.calendar.conflictHighlights')).toBe('off')
    expect(fullDay).toHaveAttribute('aria-checked', 'true')
    expect(conflicts).toHaveAttribute('aria-checked', 'false')
  })

  it('choosing Dark applies it right away and remembers it; System forgets the choice', async () => {
    const { user } = renderWithAuth(<AppearanceSettings />)
    expect(screen.getByRole('radio', { name: /System/ })).toBeChecked()

    await user.click(screen.getByRole('radio', { name: /Dark/ }))
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(window.localStorage.getItem('certpath.appearance.theme')).toBe('dark')

    await user.click(screen.getByRole('radio', { name: /System/ }))
    expect(window.localStorage.getItem('certpath.appearance.theme')).toBeNull()
    expect(document.documentElement.dataset.theme).toBe('light') // jsdom reports no dark preference
  })
})

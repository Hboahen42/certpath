// F12 Settings: the page, its links and the avatar menu. See docs/ACCEPTANCE.md.
import { beforeAll, describe, expect, it, jest } from '@jest/globals'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { AuthContext } from '../../../src/features/auth/AuthContext'
import SettingsPage from '../../../src/pages/SettingsPage'
import ProfileMenu from '../../../src/components/layout/ProfileMenu'

// The sections have their own tests (SettingsSections, AiSettingsPanel); here they are placeholders, so the page
// can be tested without Supabase or the backend.
jest.mock('../../../src/components/settings/ProfileSettings', () => ({ __esModule: true, default: () => 'Profile form' }))
jest.mock('../../../src/components/settings/AccountSettings', () => ({ __esModule: true, default: () => 'Account details' }))
jest.mock('../../../src/components/settings/AiSettings', () => ({ __esModule: true, default: () => 'AI key form' }))
jest.mock('../../../src/components/settings/DeleteAccount', () => ({ __esModule: true, default: () => 'Delete account form' }))
jest.mock('../../../src/services/authService', () => ({ __esModule: true, signOut: jest.fn(async () => ({ error: null })) }))

beforeAll(() => {
  Element.prototype.scrollTo = jest.fn() // jsdom has no layout or scrolling
})

function Where() {
  const { pathname, hash } = useLocation()
  return <p data-testid="where">{pathname}{hash}</p>
}

function renderAt(entry, ui = <SettingsPage />) {
  const auth = { user: { id: 'u1', email: 'student@semo.edu' }, profile: null, firstName: 'Ada' }
  const user = userEvent.setup()
  render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/settings" element={<><SettingsPage /><Where /></>} />
          <Route path="/certifications" element={<p>Certifications page</p>} />
          <Route path="*" element={<>{ui}<Where /></>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  )
  return user
}

describe('Settings page', () => {
  it('shows every section in order', () => {
    renderAt('/settings')
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 2 }).map(h => h.textContent))
      .toEqual(['Profile', 'Account', 'AI assistant', 'Calendar', 'Appearance', 'About CertPath', 'Delete account'])
    expect(screen.getByText(/doesn't enroll you/)).toBeInTheDocument()
  })

  it('AC-12.13 About links to the open-source repository in a new tab', () => {
    renderAt('/settings')
    const link = screen.getByRole('link', { name: /View CertPath on GitHub/ })
    expect(link).toHaveAttribute('href', 'https://github.com/Hboahen42/certpath')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(link).toHaveAccessibleName('View CertPath on GitHub (opens in a new tab)')
    expect(screen.getByText(/fork it to build your own version/)).toBeInTheDocument()
  })

  it('AC-12.10 a link from Certifications lands on the AI assistant section with a way back', async () => {
    const user = renderAt({ pathname: '/settings', hash: '#ai', state: { from: '/certifications' } })
    expect(screen.getByRole('heading', { name: 'AI assistant' })).toHaveFocus()
    expect(screen.getByRole('link', { name: 'AI assistant' })).toHaveAttribute('aria-current', 'true')
    expect(screen.getByTestId('settings-scroll').scrollTo).toHaveBeenCalled() // the cards scroll, not the page
    await user.click(screen.getByRole('link', { name: 'Back to Certifications' }))
    expect(screen.getByText('Certifications page')).toBeInTheDocument()
  })

  it('edge case: no back link when opened from elsewhere, and unknown anchors are ignored', () => {
    renderAt({ pathname: '/settings', hash: '#nope' })
    expect(screen.queryByRole('link', { name: /Back to/ })).not.toBeInTheDocument()
    expect(document.body).toHaveFocus()
  })
})

describe('Section list', () => {
  it('picking a section highlights it and moves focus to its title', async () => {
    const user = renderAt('/settings')
    const nav = screen.getByRole('navigation', { name: 'Settings sections' })
    expect(nav.querySelector('ul')).toHaveClass('overflow-x-auto')
    expect(screen.getByRole('link', { name: 'Profile' })).toHaveAttribute('aria-current', 'true')

    await user.click(screen.getByRole('link', { name: 'Calendar' }))
    expect(nav.querySelector('[aria-current="true"]')).toHaveTextContent('Calendar')
    expect(screen.getByRole('heading', { name: 'Calendar' })).toHaveFocus()
    expect(screen.getByTestId('where')).toHaveTextContent('/settings#calendar')
  })

  it('scrolls the mobile section strip to keep the active section visible', () => {
    renderAt('/settings')
    const list = screen.getByRole('navigation', { name: 'Settings sections' }).querySelector('ul')
    const content = screen.getByTestId('settings-scroll')
    const calendarLink = screen.getByRole('link', { name: 'Calendar' })
    const rect = (left, right, top = 0) => ({
      left, right, top, bottom: top + 40, width: right - left, height: 40, x: left, y: top,
    })

    jest.spyOn(list, 'getBoundingClientRect').mockReturnValue(rect(0, 120))
    jest.spyOn(calendarLink, 'getBoundingClientRect').mockReturnValue(rect(180, 240))
    list.scrollTo = jest.fn()
    Object.defineProperties(list, {
      clientWidth: { configurable: true, value: 120 },
      scrollWidth: { configurable: true, value: 500 },
      scrollLeft: { configurable: true, writable: true, value: 0 },
    })
    jest.spyOn(content, 'getBoundingClientRect').mockReturnValue(rect(0, 300))
    Object.defineProperties(content, {
      scrollTop: { configurable: true, value: 300 },
      clientHeight: { configurable: true, value: 400 },
      scrollHeight: { configurable: true, value: 1000 },
    })
    const sectionPositions = [
      ['profile', -300],
      ['account', -200],
      ['ai', -100],
      ['calendar', 0],
      ['appearance', 200],
      ['about', 300],
      ['delete', 500],
    ]
    sectionPositions.forEach(([id, top]) => {
      jest.spyOn(document.getElementById(id), 'getBoundingClientRect').mockReturnValue(rect(0, 300, top))
    })

    fireEvent.scroll(content)

    expect(list.scrollTo).toHaveBeenCalledWith({ left: 152, behavior: 'smooth' })
    expect(calendarLink).toHaveAttribute('aria-current', 'true')
  })
})

describe('Avatar menu', () => {
  it('AC-12.11 Profile and Settings open the Settings page', async () => {
    const user = renderAt('/', <ProfileMenu />)
    await user.click(screen.getByRole('button', { name: 'Profile menu' }))
    await user.click(screen.getByRole('menuitem', { name: 'Profile' }))
    expect(screen.getByTestId('where')).toHaveTextContent('/settings#profile')
    expect(screen.getByRole('heading', { name: 'Profile' })).toHaveFocus()
  })

  it('Settings is no longer marked "Soon"', async () => {
    const user = renderAt('/', <ProfileMenu />)
    await user.click(screen.getByRole('button', { name: 'Profile menu' }))
    const settings = screen.getByRole('menuitem', { name: 'Settings' })
    expect(settings).not.toHaveAttribute('aria-disabled')
    await user.click(settings)
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/settings$/)
  })
})

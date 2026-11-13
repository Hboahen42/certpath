import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogOut, Settings, User, UserCircle } from 'lucide-react'
import { useMenuButton } from '../../hooks/useMenuButton'
import { useAuth } from '../../hooks/useAuth'
import { signOut } from '../../services/authService'
import ProfileSheet from '../profile/ProfileSheet'

const ITEMS = [
  { id: 'profile', label: 'Profile', icon: UserCircle },
  { id: 'settings', label: 'Settings', icon: Settings, soon: true },
  { id: 'sign-out', label: 'Sign out', icon: LogOut },
]

/**
 * Avatar button with the account menu: the student's initial (or a person icon), their name and
 * email, Profile (edit onboarding answers), Settings (not built yet) and Sign out.
 */
export default function ProfileMenu({ avatarUrl = null, idPrefix = 'profile' }) {
  const { user, firstName } = useAuth()
  const navigate = useNavigate()
  const {
    isOpen, toggle, close, containerRef, triggerRef, registerItem, handleTriggerKeyDown, handleMenuKeyDown,
  } = useMenuButton(ITEMS.length)
  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const [profileSheetKey, setProfileSheetKey] = useState(0)
  const [isSigningOut, setIsSigningOut] = useState(false)
  const initial = firstName?.trim()?.[0]?.toUpperCase()

  const handleSelect = async (id) => {
    if (id === 'profile') {
      // Focus goes back to the avatar first, so the sheet returns focus there when it closes.
      close()
      setProfileSheetKey(key => key + 1)
      setIsProfileOpen(true)
    } else if (id === 'sign-out') {
      setIsSigningOut(true)
      await signOut()
      // AuthProvider sees SIGNED_OUT (and rotates the greeting); the route guards would also redirect.
      navigate('/welcome', { replace: true })
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        id={`${idPrefix}-menu-button`}
        onClick={toggle}
        onKeyDown={handleTriggerKeyDown}
        aria-label="Profile menu"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? `${idPrefix}-menu` : undefined}
        className="pressable flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-accent-soft text-accent ring-1 ring-line hover:ring-line-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {avatarUrl
          ? <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
          : initial
            ? <span className="text-body font-semibold" data-testid="avatar-initial">{initial}</span>
            : <User size={18} strokeWidth={1.9} aria-hidden="true" />}
      </button>

      {isOpen && (
        <div
          id={`${idPrefix}-menu`}
          role="menu"
          aria-labelledby={`${idPrefix}-menu-button`}
          onKeyDown={handleMenuKeyDown}
          className="absolute right-0 top-full z-50 mt-2 w-64 origin-top-right animate-pop-in overflow-hidden rounded-card border border-line bg-elevated p-1.5 shadow-lg"
        >
          <div className="min-w-0 px-3 pb-2 pt-1.5">
            <p className="truncate text-body font-semibold text-ink">{firstName ?? 'Your account'}</p>
            {user?.email && <p className="truncate text-footnote text-ink-muted">{user.email}</p>}
          </div>
          <div role="separator" className="mb-1 h-px bg-line" />
          {ITEMS.map(({ id, label, icon: Icon, soon }, index) => (
            <button
              key={id}
              ref={element => registerItem(index, element)}
              type="button"
              role="menuitem"
              tabIndex={-1}
              aria-disabled={soon || (id === 'sign-out' && isSigningOut) ? 'true' : undefined}
              onClick={soon ? undefined : () => handleSelect(id)}
              className={`flex w-full items-center gap-2.5 rounded-row px-3 py-2.5 text-left text-body outline-none focus-visible:bg-fill ${
                soon ? 'cursor-not-allowed text-ink-muted' : 'text-ink hover:bg-fill'
              }`}
            >
              <Icon size={16} aria-hidden="true" className="shrink-0" />
              <span className="flex-1">{id === 'sign-out' && isSigningOut ? 'Signing out…' : label}</span>
              {soon && <span className="rounded-full bg-fill px-2 py-0.5 text-caption font-medium text-ink-muted">Soon</span>}
            </button>
          ))}
        </div>
      )}

      <ProfileSheet key={profileSheetKey} isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
    </div>
  )
}

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2, LogOut } from 'lucide-react'
import FormAlert from '../auth/FormAlert'
import PasswordRevealButton from '../ui/PasswordRevealButton'
import { PASSWORD_RULE_HINT, validateNewPassword } from '../../features/auth/authForms'
import { usePasswordReveal } from '../../hooks/usePasswordReveal'
import { mapAuthError } from '../../features/auth/authErrors'
import { signInMethods } from '../../features/settings/account'
import { useAuth } from '../../hooks/useAuth'
import { signOut, updatePassword } from '../../services/authService'

const FIELD = 'app-field'

/** Email, how the student signs in, change password (email accounts only) and sign out. */
export default function AccountSettings() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const methods = signInMethods(user)
  const [isSigningOut, setIsSigningOut] = useState(false)

  const handleSignOut = async () => {
    setIsSigningOut(true)
    await signOut()
    navigate('/welcome', { replace: true })
  }

  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-body sm:grid-cols-[10rem_1fr]">
        <dt className="text-ink-muted">Email</dt>
        <dd className="min-w-0 break-words text-ink">{user?.email ?? '—'}</dd>
        <dt className="text-ink-muted">Sign-in method</dt>
        <dd className="text-ink">{methods.labels.length > 0 ? methods.labels.join(', ') : '—'}</dd>
      </dl>

      {methods.canChangePassword ? (
        <ChangePasswordForm />
      ) : (
        <p className="text-footnote text-ink-muted">
          You use Google to sign in. To change your password, update it in your Google account.
        </p>
      )}

      <div className="border-t border-line pt-4">
        <button type="button" onClick={handleSignOut} disabled={isSigningOut} className="app-button-secondary disabled:opacity-60">
          {isSigningOut ? <Loader2 size={16} aria-hidden="true" className="animate-spin" /> : <LogOut size={16} aria-hidden="true" />}
          {isSigningOut ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
    </div>
  )
}

function ChangePasswordForm() {
  const [form, setForm] = useState({ password: '', confirmPassword: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [savedMessage, setSavedMessage] = useState(null)
  const [isSaving, setIsSaving] = useState(false)

  const setField = (field, value) => {
    setForm(previous => ({ ...previous, [field]: value }))
    setErrors(previous => ({ ...previous, [field]: undefined }))
    setSavedMessage(null)
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSaving) return
    setFormError(null)
    const found = validateNewPassword(form)
    const first = ['password', 'confirmPassword'].find(field => found[field])
    if (first) {
      setErrors(found)
      document.getElementById(`settings-${first}`)?.focus()
      return
    }
    setIsSaving(true)
    const { error } = await updatePassword(form.password)
    setIsSaving(false)
    if (error) {
      setFormError(mapAuthError(error))
      return
    }
    setForm({ password: '', confirmPassword: '' })
    setSavedMessage('Password updated. Use it the next time you sign in.')
  }

  const describedBy = field => (errors[field] ? `settings-${field}-error` : field === 'password' ? 'settings-password-hint' : undefined)

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3" aria-labelledby="settings-password-heading">
      <h3 id="settings-password-heading" className="text-body font-semibold text-ink">Change password</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="settings-password" className="app-label">New password</label>
          <PasswordInput
            id="settings-password"
            value={form.password}
            onChange={value => setField('password', value)}
            invalid={Boolean(errors.password)}
            describedBy={describedBy('password')}
          />
          {errors.password
            ? <p id="settings-password-error" className="mt-1 text-footnote text-danger">{errors.password}</p>
            : <p id="settings-password-hint" className="mt-1 text-footnote text-ink-muted">{PASSWORD_RULE_HINT}</p>}
        </div>
        <div>
          <label htmlFor="settings-confirmPassword" className="app-label">Confirm new password</label>
          <PasswordInput
            id="settings-confirmPassword"
            value={form.confirmPassword}
            onChange={value => setField('confirmPassword', value)}
            invalid={Boolean(errors.confirmPassword)}
            describedBy={describedBy('confirmPassword')}
          />
          {errors.confirmPassword && <p id="settings-confirmPassword-error" className="mt-1 text-footnote text-danger">{errors.confirmPassword}</p>}
        </div>
      </div>
      <FormAlert>{formError}</FormAlert>
      <FormAlert tone="success">{savedMessage}</FormAlert>
      <button type="submit" disabled={isSaving} className="app-button-primary disabled:opacity-60">
        {isSaving && <Loader2 size={16} aria-hidden="true" className="animate-spin" />}
        Update password
      </button>
    </form>
  )
}

/** A new-password input with the eye button (shown once something is typed) inside its right edge. */
function PasswordInput({ id, value, onChange, invalid, describedBy }) {
  const { hasValue, isRevealed, toggle } = usePasswordReveal(value)
  return (
    <div className="relative">
      <input
        id={id}
        type={isRevealed ? 'text' : 'password'}
        value={value}
        onChange={event => onChange(event.target.value)}
        autoComplete="new-password"
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className={`${FIELD} pr-11`}
      />
      {hasValue && (
        <PasswordRevealButton
          isRevealed={isRevealed}
          onToggle={toggle}
          controls={id}
          className="absolute right-1 top-1/2 h-9 w-9 -translate-y-1/2"
        />
      )}
    </div>
  )
}

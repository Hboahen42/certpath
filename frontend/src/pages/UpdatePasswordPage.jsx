import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle2, Link2Off, Loader2 } from 'lucide-react'
import FlowScreen from '../components/flow/FlowScreen'
import FlowField from '../components/flow/FlowField'
import FormAlert from '../components/auth/FormAlert'
import { LoadingScreen } from '../components/ui/StatusScreen'
import { MIN_PASSWORD_LENGTH, firstErrorField, validateNewPassword } from '../features/auth/authForms'
import { mapAuthError } from '../features/auth/authErrors'
import { useAuth } from '../hooks/useAuth'
import { updatePassword } from '../services/authService'

const FIELDS = ['password', 'confirmPassword']

const iconTile = (Icon, tone) => (
  <span className={`flex h-16 w-16 items-center justify-center rounded-[1.25rem] ${tone}`}>
    <Icon size={30} strokeWidth={1.8} aria-hidden="true" />
  </span>
)

/**
 * Reached from the reset email: supabase-js exchanges the link's code for a short recovery session on
 * page load (AuthProvider routes PASSWORD_RECOVERY here). Without a session the link was bad or old.
 */
export default function UpdatePasswordPage() {
  const { loading, user } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ password: '', confirmPassword: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isDone, setIsDone] = useState(false)

  if (loading) return <LoadingScreen />

  if (!user) {
    return (
      <FlowScreen
        onBack={() => navigate('/sign-in')}
        icon={iconTile(Link2Off, 'bg-danger-soft text-danger')}
        title="Link expired"
        subtitle="This reset link has expired, was already used, or was opened in a different browser."
        footer={<button type="button" onClick={() => navigate('/forgot-password')} className="flow-cta">Send a new link</button>}
      />
    )
  }

  if (isDone) {
    return (
      <FlowScreen
        icon={iconTile(CheckCircle2, 'bg-success-soft text-success')}
        title="Password updated"
        subtitle="You're all set. Use your new password next time you sign in."
        footer={<button type="button" onClick={() => navigate('/', { replace: true })} className="flow-cta">Continue to CertPath</button>}
      />
    )
  }

  const setField = (field, value) => {
    setForm(previous => ({ ...previous, [field]: value }))
    setErrors(previous => ({ ...previous, [field]: undefined }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSubmitting) return
    setFormError(null)
    const found = validateNewPassword(form)
    const first = firstErrorField(found, FIELDS)
    if (first) {
      setErrors(found)
      document.getElementById(first)?.focus()
      return
    }
    setIsSubmitting(true)
    const { error } = await updatePassword(form.password)
    setIsSubmitting(false)
    if (error) {
      setFormError(mapAuthError(error))
      return
    }
    setIsDone(true)
  }

  return (
    <FlowScreen
      title="Choose a new password"
      subtitle={user.email ? <>For <span className="break-all font-semibold text-ink">{user.email}</span></> : null}
      footer={(
        <div className="space-y-4">
          <FormAlert>{formError}</FormAlert>
          <button type="submit" form="update-password-form" disabled={isSubmitting} className="flow-cta">
            {isSubmitting && <Loader2 size={19} aria-hidden="true" className="animate-spin" />}
            Update password
          </button>
        </div>
      )}
    >
      <form id="update-password-form" onSubmit={handleSubmit} noValidate className="space-y-5" aria-labelledby="flow-title">
        <FlowField
          id="password"
          label="New password"
          type="password"
          value={form.password}
          onChange={value => setField('password', value)}
          error={errors.password}
          hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
          autoComplete="new-password"
          disabled={isSubmitting}
        />
        <FlowField
          id="confirmPassword"
          label="Confirm new password"
          type="password"
          value={form.confirmPassword}
          onChange={value => setField('confirmPassword', value)}
          error={errors.confirmPassword}
          autoComplete="new-password"
          disabled={isSubmitting}
        />
      </form>
    </FlowScreen>
  )
}

import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Loader2, MailCheck } from 'lucide-react'
import FlowScreen from '../components/flow/FlowScreen'
import FlowField from '../components/flow/FlowField'
import FormAlert from '../components/auth/FormAlert'
import { normalizeEmail, validateEmailOnly } from '../features/auth/authForms'
import { NETWORK_ERROR, mapAuthError } from '../features/auth/authErrors'
import { requestPasswordReset } from '../services/authService'

// Only errors that say nothing about whether the account exists are shown; anything else gets the
// same "if an account exists" reply as a success.
const SHOWN_ERRORS = new Set(['over_email_send_rate_limit', 'over_request_rate_limit', 'email_address_invalid'])

export default function ForgotPasswordPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const [email, setEmail] = useState(location.state?.email ?? '')
  const [error, setError] = useState(null)
  const [formError, setFormError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [sentTo, setSentTo] = useState(null)
  const backToSignIn = () => navigate('/sign-in', { state: { email: sentTo ?? email } })

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSubmitting) return
    setFormError(null)
    const found = validateEmailOnly({ email })
    if (found.email) {
      setError(found.email)
      document.getElementById('email')?.focus()
      return
    }
    setIsSubmitting(true)
    const { error: resetError } = await requestPasswordReset(email)
    setIsSubmitting(false)
    const message = resetError ? mapAuthError(resetError) : null
    if (resetError && (SHOWN_ERRORS.has(resetError.code) || resetError.status === 429 || message === NETWORK_ERROR)) {
      setFormError(message)
      return
    }
    setSentTo(normalizeEmail(email))
  }

  if (sentTo) {
    return (
      <FlowScreen
        onBack={backToSignIn}
        title="Check your inbox"
        subtitle={(
          <>
            If an account exists for <span className="break-all font-semibold text-ink">{sentTo}</span>, a reset link
            is on its way. Open it on this device; it expires in an hour.
          </>
        )}
        icon={(
          <span className="flex h-16 w-16 items-center justify-center rounded-[1.25rem] bg-accent-soft text-accent">
            <MailCheck size={30} strokeWidth={1.8} aria-hidden="true" />
          </span>
        )}
        footer={<button type="button" onClick={backToSignIn} className="flow-cta">Back to sign in</button>}
      >
        <p role="status" className="sr-only">Reset email requested for {sentTo}.</p>
      </FlowScreen>
    )
  }

  return (
    <FlowScreen
      onBack={backToSignIn}
      title="Reset your password"
      subtitle="Enter your account's email and we'll send you a link to choose a new one."
      footer={(
        <div className="space-y-4">
          <FormAlert>{formError}</FormAlert>
          <button type="submit" form="forgot-form" disabled={isSubmitting} className="flow-cta">
            {isSubmitting && <Loader2 size={19} aria-hidden="true" className="animate-spin" />}
            Send reset link
          </button>
          <p className="text-center text-body text-ink-muted">
            Remembered it? <Link to="/sign-in" state={{ email }} className="flow-link">Sign in</Link>
          </p>
        </div>
      )}
    >
      <form id="forgot-form" onSubmit={handleSubmit} noValidate aria-labelledby="flow-title">
        <FlowField
          id="email"
          label="Email"
          type="email"
          value={email}
          onChange={value => { setEmail(value); setError(null) }}
          error={error}
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="example@email.com"
          disabled={isSubmitting}
        />
      </form>
    </FlowScreen>
  )
}

import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import FlowScreen from '../components/flow/FlowScreen'
import FlowField from '../components/flow/FlowField'
import FormAlert from '../components/auth/FormAlert'
import ProviderButtons from '../components/auth/ProviderButtons'
import { firstErrorField, validateSignIn } from '../features/auth/authForms'
import { mapAuthError } from '../features/auth/authErrors'
import { pickSignInLine } from '../features/auth/authCopy'
import { sanitizeReturnTo } from '../features/auth/returnTo'
import { resetGreeting } from '../hooks/useGreeting'
import { useProviderSignIn } from '../hooks/useProviderSignIn'
import { signInWithPassword } from '../services/authService'

const FIELDS = ['email', 'password']

export default function SignInPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const returnTo = sanitizeReturnTo(location.state?.from)
  const carry = location.state?.from ? { from: location.state.from } : undefined
  const notice = location.state?.notice ?? null
  const [subtitle] = useState(() => pickSignInLine())
  const [form, setForm] = useState({ email: location.state?.email ?? '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [failedAttempts, setFailedAttempts] = useState(0)
  const oauth = useProviderSignIn(returnTo)
  const isBusy = isSubmitting || oauth.pendingId !== null

  // After a failed attempt, put the cursor back in the (now re-enabled, emptied) password field.
  useEffect(() => {
    if (failedAttempts > 0) document.getElementById('password')?.focus()
  }, [failedAttempts])

  const setField = (field, value) => {
    setForm(previous => ({ ...previous, [field]: value }))
    setErrors(previous => ({ ...previous, [field]: undefined }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isBusy) return
    setFormError(null)
    const found = validateSignIn(form)
    const first = firstErrorField(found, FIELDS)
    if (first) {
      setErrors(found)
      document.getElementById(first)?.focus()
      return
    }

    setIsSubmitting(true)
    // A real sign-in starts a new greeting. Cleared before the request so it's in place before the
    // session change re-routes to the Schedule page.
    resetGreeting()
    const { error } = await signInWithPassword(form)
    if (error) {
      setIsSubmitting(false)
      setFormError(mapAuthError(error))
      setForm(previous => ({ ...previous, password: '' }))
      setFailedAttempts(count => count + 1)
      return
    }
    navigate(returnTo ?? '/', { replace: true })
  }

  return (
    <FlowScreen
      onBack={() => navigate('/welcome', { state: carry })}
      title="Welcome back"
      subtitle={subtitle}
      footer={(
        <div className="space-y-4">
          <FormAlert id="sign-in-error">{formError ?? oauth.error}</FormAlert>
          <button type="submit" form="sign-in-form" disabled={isBusy} className="flow-cta">
            {isSubmitting && <Loader2 size={19} aria-hidden="true" className="animate-spin" />}
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </button>
          <p className="text-center text-body text-ink-muted">
            New to CertPath?{' '}
            <Link to="/get-started" state={carry} className="flow-link">Get started</Link>
          </p>
        </div>
      )}
    >
      {notice && <div className="mb-6"><FormAlert tone={notice.tone ?? 'info'}>{notice.text}</FormAlert></div>}

      <ProviderButtons
        providers={oauth.providers}
        onSelect={oauth.start}
        pendingId={oauth.pendingId}
        disabled={isSubmitting}
        dividerLabel="or sign in with email"
      />

      <form id="sign-in-form" onSubmit={handleSubmit} noValidate className="space-y-5" aria-labelledby="flow-title">
        <FlowField
          id="email"
          label="Email"
          type="email"
          value={form.email}
          onChange={value => setField('email', value)}
          error={errors.email}
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="example@email.com"
          disabled={isBusy}
        />
        <FlowField
          id="password"
          label="Password"
          type="password"
          value={form.password}
          onChange={value => setField('password', value)}
          error={errors.password}
          autoComplete="current-password"
          placeholder="Your password"
          disabled={isBusy}
          trailing={(
            <Link to="/forgot-password" state={{ email: form.email }} className="shrink-0 text-footnote font-semibold text-accent hover:underline">
              Forgot password?
            </Link>
          )}
        />
      </form>
    </FlowScreen>
  )
}

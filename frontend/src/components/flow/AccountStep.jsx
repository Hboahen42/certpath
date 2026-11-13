import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2, MailCheck } from 'lucide-react'
import FlowScreen from './FlowScreen'
import FlowField from './FlowField'
import FormAlert from '../auth/FormAlert'
import ProviderButtons from '../auth/ProviderButtons'
import { MIN_PASSWORD_LENGTH, firstErrorField, normalizeEmail, validateAccount } from '../../features/auth/authForms'
import { mapAuthError } from '../../features/auth/authErrors'
import { saveReturnTo } from '../../features/auth/returnTo'
import { getBrowserStorage } from '../../features/greeting/greetingSession'
import { resetGreeting } from '../../hooks/useGreeting'
import { useProviderSignIn } from '../../hooks/useProviderSignIn'
import { resendSignupEmail, signUp } from '../../services/authService'

const FIELDS = ['email', 'password']
const RESEND_COOLDOWN_S = 30

/**
 * Last step of Get started: create the account (Google, or email + password). The answers are already
 * saved on this device as a draft; once the student is signed in, OnboardingPage writes them to their
 * profile. With email confirmation on, this shows "Check your inbox" until the link is opened.
 */
export default function AccountStep({ form, progress, onBack, returnTo, titleRef }) {
  const navigate = useNavigate()
  const oauth = useProviderSignIn(returnTo)
  const [fields, setFields] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [sentTo, setSentTo] = useState(null)
  const [cooldown, setCooldown] = useState(0)
  const [resendNote, setResendNote] = useState(null)
  const isBusy = isSubmitting || oauth.pendingId !== null
  const name = form.firstName.trim()

  useEffect(() => {
    if (cooldown <= 0) return undefined
    const timer = setTimeout(() => setCooldown(seconds => seconds - 1), 1000)
    return () => clearTimeout(timer)
  }, [cooldown])

  const setField = (field, value) => {
    setFields(previous => ({ ...previous, [field]: value }))
    setErrors(previous => ({ ...previous, [field]: undefined }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isBusy) return
    setFormError(null)
    const found = validateAccount(fields)
    const first = firstErrorField(found, FIELDS)
    if (first) {
      setErrors(found)
      document.getElementById(`account-${first}`)?.focus()
      return
    }
    setIsSubmitting(true)
    resetGreeting()
    saveReturnTo(getBrowserStorage('sessionStorage'), returnTo)
    const { data, error } = await signUp({ ...fields, firstName: form.firstName })
    setIsSubmitting(false)
    if (error) {
      setFormError(mapAuthError(error))
      return
    }
    if (data?.session) {
      // Confirmation off: signed in already; /onboarding saves the draft answers.
      navigate(returnTo ?? '/', { replace: true })
      return
    }
    // Supabase answers the same way for an email that already has an account, so this never reveals it.
    setSentTo(normalizeEmail(fields.email))
    setCooldown(RESEND_COOLDOWN_S)
  }

  const handleResend = async () => {
    setResendNote(null)
    setCooldown(RESEND_COOLDOWN_S)
    const { error } = await resendSignupEmail(sentTo)
    setResendNote(error ? { tone: 'error', text: mapAuthError(error) } : { tone: 'success', text: 'Sent. Give it a minute and check spam too.' })
  }

  if (sentTo) {
    return (
      <FlowScreen
        onBack={() => { setSentTo(null); setResendNote(null) }}
        progress={progress}
        title="Check your inbox"
        subtitle={(
          <>
            We sent a link to <span className="break-all font-semibold text-ink">{sentTo}</span>. Open it on this
            device to finish. Your answers are saved here.
          </>
        )}
        titleRef={titleRef}
        icon={(
          <span className="flex h-16 w-16 items-center justify-center rounded-[1.25rem] bg-accent-soft text-accent">
            <MailCheck size={30} strokeWidth={1.8} aria-hidden="true" />
          </span>
        )}
        footer={(
          <div className="space-y-4">
            {resendNote && <FormAlert tone={resendNote.tone}>{resendNote.text}</FormAlert>}
            <button type="button" onClick={handleResend} disabled={cooldown > 0} className="flow-cta-secondary">
              {cooldown > 0 ? `Resend email in ${cooldown}s` : 'Resend email'}
            </button>
            <p className="text-center text-body text-ink-muted">
              Wrong address?{' '}
              <button type="button" onClick={() => { setSentTo(null); setResendNote(null) }} className="flow-link">
                Use a different email
              </button>
            </p>
          </div>
        )}
      >
        <p role="status" className="sr-only">Confirmation email sent to {sentTo}.</p>
      </FlowScreen>
    )
  }

  return (
    <FlowScreen
      onBack={onBack}
      progress={progress}
      title={name ? `Save your plan, ${name}` : 'Save your plan'}
      subtitle="Create a free account so your schedule is waiting whenever you come back."
      titleRef={titleRef}
      footer={(
        <div className="space-y-4">
          <FormAlert>{formError ?? oauth.error}</FormAlert>
          <button type="submit" form="account-form" disabled={isBusy} className="flow-cta">
            {isSubmitting && <Loader2 size={19} aria-hidden="true" className="animate-spin" />}
            {isSubmitting ? 'Creating account…' : 'Create account'}
          </button>
        </div>
      )}
    >
      <ProviderButtons
        providers={oauth.providers}
        onSelect={oauth.start}
        pendingId={oauth.pendingId}
        disabled={isSubmitting}
        dividerLabel="or use your email"
      />
      <form id="account-form" onSubmit={handleSubmit} noValidate className="space-y-5" aria-labelledby="flow-title">
        <FlowField
          id="account-email"
          label="Email"
          type="email"
          value={fields.email}
          onChange={value => setField('email', value)}
          error={errors.email}
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="you@school.edu"
          disabled={isBusy}
        />
        <FlowField
          id="account-password"
          label="Password"
          type="password"
          value={fields.password}
          onChange={value => setField('password', value)}
          error={errors.password}
          hint={`At least ${MIN_PASSWORD_LENGTH} characters.`}
          autoComplete="new-password"
          placeholder="Create a password"
          disabled={isBusy}
        />
      </form>
    </FlowScreen>
  )
}

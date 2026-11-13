import { useCallback, useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import QuestionScreen from '../components/flow/QuestionScreen'
import { LoadingScreen } from '../components/ui/StatusScreen'
import { ONBOARDING_STEPS, createEmptyProfileForm, profileFormToRow, profileToForm } from '../features/onboarding/onboardingForm'
import { clearDraft, isDraftComplete, loadDraft, saveDraft } from '../features/onboarding/onboardingDraft'
import { getFirstName } from '../features/greeting/pickGreeting'
import { sanitizeReturnTo } from '../features/auth/returnTo'
import { getBrowserStorage } from '../features/greeting/greetingSession'
import { useAuth } from '../hooks/useAuth'
import { startFirstLoginGreeting } from '../hooks/useGreeting'
import { useOnboardingSteps } from '../hooks/useOnboardingSteps'
import { saveProfile } from '../services/profileService'
import { signOut } from '../services/authService'

const SAVE_ERROR = "We couldn't save your answers. Check your connection and try again."
const local = () => getBrowserStorage('localStorage')

/**
 * /onboarding (signed in, onboarding not finished). Most students arrive here straight from Get started
 * with their answers in a draft: those are saved right away and they land on the app. Otherwise (Google
 * sign-in from the sign-in page, or a confirmation link opened on another device) the questions are asked
 * here, prefilled with the provider's first name.
 */
export default function OnboardingPage() {
  const { user, profile, profileStatus } = useAuth()
  const location = useLocation()
  const returnTo = sanitizeReturnTo(location.state?.from)

  if (profileStatus === 'loading' || profileStatus === 'none') return <LoadingScreen />
  if (profile?.onboardedAt) return <Navigate to={returnTo ?? '/'} replace />
  return <OnboardingFlow key={user.id} user={user} profile={profile} returnTo={returnTo} />
}

function OnboardingFlow({ user, profile, returnTo }) {
  const { applyProfile } = useAuth()
  const navigate = useNavigate()
  const [draft] = useState(() => loadDraft(local()))
  const [autoSave, setAutoSave] = useState(() => (isDraftComplete(draft) ? 'saving' : 'off'))
  const [isSaving, setIsSaving] = useState(false)
  const [formError, setFormError] = useState(null)
  const persist = useCallback(value => saveDraft(local(), value), [])

  const flow = useOnboardingSteps({
    steps: ONBOARDING_STEPS,
    initialForm: draft?.form ?? (profile ? profileToForm(profile) : createEmptyProfileForm(getFirstName(user) ?? '')),
    initialStep: autoSave === 'saving' ? 'goal' : draft?.step,
    onPersist: persist,
  })

  const finishWith = useCallback(async (form) => {
    const { data, error } = await saveProfile(user.id, profileFormToRow(form), { completeOnboarding: true })
    if (error || !data) return false
    clearDraft(local())
    startFirstLoginGreeting()
    applyProfile(data)
    navigate(returnTo ?? '/', { replace: true })
    return true
  }, [user.id, applyProfile, navigate, returnTo])

  // Answers from Get started: save them without asking again.
  useEffect(() => {
    if (autoSave !== 'saving') return undefined
    let active = true
    finishWith(draft.form).then((saved) => {
      if (active && !saved) {
        setAutoSave('failed')
        setFormError(SAVE_ERROR)
      }
    })
    return () => { active = false }
  }, [autoSave, draft, finishWith])

  if (autoSave === 'saving') return <LoadingScreen label="Setting up your account" />

  const finish = async (form) => {
    setIsSaving(true)
    setFormError(null)
    if (!(await finishWith(form))) {
      setIsSaving(false)
      setFormError(SAVE_ERROR)
    }
  }

  const handlePrimary = () => {
    if (!flow.next({ stay: flow.isLast })) return
    if (flow.isLast) finish(flow.form)
  }

  const handleSkip = () => {
    const skipped = flow.skip()
    if (flow.isLast) finish(skipped)
  }

  const handleSignOut = async () => {
    await signOut()
    navigate('/welcome', { replace: true })
  }

  return (
    <QuestionScreen
      flow={flow}
      progress={{ current: flow.stepIndex + 1, total: ONBOARDING_STEPS.length }}
      onBack={flow.isFirst ? undefined : flow.back}
      primaryLabel={flow.isLast ? (isSaving ? 'Saving…' : 'Finish') : 'Continue'}
      onPrimary={handlePrimary}
      onSkip={handleSkip}
      isBusy={isSaving}
      formError={formError}
      footerExtra={flow.isFirst && (
        <p className="text-center text-footnote text-ink-muted">
          Signed in as <span className="break-all">{user.email}</span>.{' '}
          <button type="button" onClick={handleSignOut} className="flow-link">Not you?</button>
        </p>
      )}
    />
  )
}

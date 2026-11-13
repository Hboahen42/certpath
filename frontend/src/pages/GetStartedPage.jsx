import { useCallback, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import QuestionScreen from '../components/flow/QuestionScreen'
import AccountStep from '../components/flow/AccountStep'
import { ONBOARDING_STEPS, createEmptyProfileForm } from '../features/onboarding/onboardingForm'
import { loadDraft, saveDraft } from '../features/onboarding/onboardingDraft'
import { sanitizeReturnTo } from '../features/auth/returnTo'
import { getBrowserStorage } from '../features/greeting/greetingSession'
import { useOnboardingSteps } from '../hooks/useOnboardingSteps'

const STEPS = [...ONBOARDING_STEPS, 'account']

/**
 * /get-started (signed out): the onboarding questions first, then "Save your plan" (create the account).
 * Answers are kept as a draft on this device, so a reload, the email-confirmation tab or the Google
 * round trip picks up where the student left off; /onboarding saves them once they're signed in.
 */
export default function GetStartedPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const returnTo = sanitizeReturnTo(location.state?.from)
  const [draft] = useState(() => loadDraft(getBrowserStorage('localStorage')))
  const persist = useCallback(value => saveDraft(getBrowserStorage('localStorage'), value), [])
  const flow = useOnboardingSteps({
    steps: STEPS,
    initialForm: draft?.form ?? createEmptyProfileForm(),
    initialStep: draft?.step,
    onPersist: persist,
  })
  const progress = { current: flow.stepIndex + 1, total: STEPS.length }
  const onBack = flow.isFirst ? () => navigate('/welcome', { state: location.state }) : flow.back

  if (flow.step === 'account') {
    return <AccountStep form={flow.form} progress={progress} onBack={onBack} returnTo={returnTo} titleRef={flow.titleRef} />
  }

  return (
    <QuestionScreen
      flow={flow}
      progress={progress}
      onBack={onBack}
      onPrimary={() => flow.next()}
      onSkip={flow.skip}
      footerExtra={flow.isFirst && (
        <p className="text-center text-body text-ink-muted">
          Already have an account?{' '}
          <Link to="/sign-in" state={location.state} className="flow-link">Sign in</Link>
        </p>
      )}
    />
  )
}

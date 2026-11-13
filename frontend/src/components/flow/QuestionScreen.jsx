import { Loader2 } from 'lucide-react'
import FlowScreen from './FlowScreen'
import OnboardingQuestion from './OnboardingQuestion'
import FormAlert from '../auth/FormAlert'
import { STEP_COPY } from '../../features/onboarding/onboardingCopy'

/**
 * One onboarding question as a full screen: Back + progress, the question, the answer controls,
 * "Skip" at the top right for optional questions, and the main button pinned at the bottom.
 *   flow          From useOnboardingSteps().
 *   onPrimary     Main button / Enter key handler.
 *   onSkip        Skip handler (shown on every step except the name).
 *   footerExtra   Optional element under the main button (e.g. "Already have an account? Sign in").
 */
export default function QuestionScreen({
  flow, progress, onBack, primaryLabel = 'Continue', onPrimary, onSkip, isBusy = false, formError = null, footerExtra = null,
}) {
  const copy = STEP_COPY[flow.step]
  const canSkip = flow.step !== 'name' && onSkip

  return (
    <FlowScreen
      onBack={onBack}
      progress={progress}
      title={copy.title}
      subtitle={copy.subtitle}
      titleRef={flow.titleRef}
      headerAction={canSkip && (
        <button
          type="button"
          onClick={onSkip}
          disabled={isBusy}
          className="pressable rounded-full px-1 py-2 text-body font-semibold text-ink-muted hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50"
        >
          Skip
        </button>
      )}
      footer={(
        <div className="space-y-4">
          <FormAlert>{formError}</FormAlert>
          <button type="submit" form="onboarding-form" disabled={isBusy} className="flow-cta">
            {isBusy && <Loader2 size={19} aria-hidden="true" className="animate-spin" />}
            {primaryLabel}
          </button>
          {footerExtra}
        </div>
      )}
    >
      <form
        id="onboarding-form"
        noValidate
        aria-labelledby="flow-title"
        onSubmit={(event) => { event.preventDefault(); if (!isBusy) onPrimary() }}
      >
        <OnboardingQuestion
          step={flow.step}
          form={flow.form}
          errors={flow.errors}
          onChange={flow.setField}
          labelledBy="flow-title"
        />
      </form>
    </FlowScreen>
  )
}

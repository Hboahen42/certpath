import { useEffect, useRef, useState } from 'react'
import { ONBOARDING_STEPS, skipStep, validateStep } from '../features/onboarding/onboardingForm'

/**
 * Step state for the onboarding questions (Get started and /onboarding).
 *   steps        Step ids in order; ids outside ONBOARDING_STEPS (e.g. 'account') aren't validated here.
 *   initialForm  Starting answers.
 *   initialStep  Step id to resume on (e.g. from a saved draft).
 *   onPersist    Called with { form, step } after every change (e.g. to save a draft).
 * Returns { form, step, stepIndex, errors, isFirst, isLast, setField, next, back, skip, titleRef }.
 * The step title (titleRef) gets focus when the step changes, so screen readers read the new question.
 */
export function useOnboardingSteps({ steps, initialForm, initialStep, onPersist }) {
  const [form, setForm] = useState(initialForm)
  const [stepIndex, setStepIndex] = useState(() => Math.max(0, steps.indexOf(initialStep)))
  const [errors, setErrors] = useState({})
  const titleRef = useRef(null)
  const hasMovedRef = useRef(false)
  const step = steps[stepIndex]

  useEffect(() => {
    if (hasMovedRef.current) titleRef.current?.focus()
    hasMovedRef.current = true
  }, [stepIndex])

  useEffect(() => {
    onPersist?.({ form, step })
  }, [form, step, onPersist])

  const go = (index) => {
    setErrors({})
    setStepIndex(Math.min(steps.length - 1, Math.max(0, index)))
  }

  /** Validates the current step. Returns true when it's valid (and moves on unless `stay`). */
  const next = ({ stay = false } = {}) => {
    const found = ONBOARDING_STEPS.includes(step) ? validateStep(step, form) : {}
    const firstKey = Object.keys(found)[0]
    if (firstKey) {
      setErrors(found)
      document.getElementById(`onboarding-${firstKey}`)?.focus()
      return false
    }
    if (!stay) go(stepIndex + 1)
    return true
  }

  /** Clears the current (optional) step's answer and moves on. Returns the updated form. */
  const skip = () => {
    const skipped = skipStep(step, form)
    setForm(skipped)
    if (stepIndex < steps.length - 1) go(stepIndex + 1)
    return skipped
  }

  return {
    form,
    step,
    stepIndex,
    errors,
    isFirst: stepIndex === 0,
    isLast: stepIndex === steps.length - 1,
    setField: (field, value) => {
      setForm(previous => ({ ...previous, [field]: value }))
      setErrors({})
    },
    next,
    back: () => go(stepIndex - 1),
    skip,
    titleRef,
  }
}

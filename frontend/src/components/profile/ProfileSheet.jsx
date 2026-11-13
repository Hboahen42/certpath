import { useState } from 'react'
import { Loader2, X } from 'lucide-react'
import Sheet from '../ui/Sheet'
import FormAlert from '../auth/FormAlert'
import { CareerGoalField, MajorField, NameField, SchoolField } from '../onboarding/ProfileFields'
import { profileFormToRow, profileToForm, validateProfileForm } from '../../features/onboarding/onboardingForm'
import { useAuth } from '../../hooks/useAuth'
import { saveProfile } from '../../services/profileService'

const PREFIX = 'profile-'
const FOCUS_ORDER = ['firstName', 'schoolOther', 'major']

/**
 * Edit the onboarding answers. Give it a new `key` each time it opens (see ProfileMenu) so the form starts
 * from the saved profile; the key stays the same while it closes, so the exit animation still plays.
 */
export default function ProfileSheet({ isOpen, onClose }) {
  const { user, profile, applyProfile } = useAuth()
  const [form, setForm] = useState(() => profileToForm(profile))
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState(null)
  const [isSaving, setIsSaving] = useState(false)

  const setField = (field, value) => {
    setForm(previous => ({ ...previous, [field]: value }))
    setErrors(previous => ({ ...previous, [field]: undefined }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    const found = validateProfileForm(form)
    const first = FOCUS_ORDER.find(field => found[field]) ?? Object.keys(found)[0]
    if (first) {
      setErrors(found)
      document.getElementById(`${PREFIX}${first}`)?.focus()
      return
    }
    setIsSaving(true)
    setFormError(null)
    const { data, error } = await saveProfile(user.id, profileFormToRow(form))
    setIsSaving(false)
    if (error || !data) {
      setFormError("We couldn't save your changes. Check your connection and try again.")
      return
    }
    applyProfile(data)
    onClose()
  }

  const fieldProps = { form, errors, onChange: setField, idPrefix: PREFIX }

  return (
    <Sheet isOpen={isOpen} onClose={onClose} labelledBy="profile-title">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="profile-title" className="text-title text-ink">Profile</h2>
          {user?.email && <p className="mt-0.5 truncate text-footnote text-ink-muted">{user.email}</p>}
        </div>
        <button type="button" onClick={onClose} className="app-icon-button shrink-0" aria-label="Close">
          <X size={17} />
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-5">
        <section className="space-y-2">
          <NameField {...fieldProps} />
        </section>
        <section className="space-y-2">
          <h3 id="profile-school-label" className="px-1 text-footnote font-medium text-ink-muted">School</h3>
          <SchoolField {...fieldProps} labelledBy="profile-school-label" />
        </section>
        <section className="space-y-2">
          <MajorField {...fieldProps} />
        </section>
        <section className="space-y-2">
          <h3 id="profile-goal-label" className="px-1 text-footnote font-medium text-ink-muted">Career goal</h3>
          <CareerGoalField {...fieldProps} labelledBy="profile-goal-label" />
        </section>

        <FormAlert>{formError}</FormAlert>

        <div className="flex gap-2 border-t border-line pt-4">
          <button type="button" onClick={onClose} className="app-button-secondary flex-1">Cancel</button>
          <button type="submit" disabled={isSaving} className="app-button-primary flex-1 disabled:opacity-60">
            {isSaving && <Loader2 size={16} aria-hidden="true" className="animate-spin" />}
            Save
          </button>
        </div>
      </form>
    </Sheet>
  )
}

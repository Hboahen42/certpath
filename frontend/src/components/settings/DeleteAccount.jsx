import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Loader2, Trash2 } from 'lucide-react'
import Sheet from '../ui/Sheet'
import FormAlert from '../auth/FormAlert'
import { DELETE_CONFIRM_WORD, deleteAccountErrorMessage, isDeleteConfirmed } from '../../features/settings/account'
import { deleteAccount } from '../../services/accountService'
import { signOutLocally } from '../../services/authService'

const WHAT_GOES = [
  'Your profile, including your name, school, major, and career goal',
  'Your semesters and planned classes',
  'Your saved AI key and certification research',
  'Courses you\'ve marked as taken',
]

/**
 * Settings > Delete account. Opens a sheet that lists what is deleted and needs DELETE typed before the button
 * works. Only after the server confirms is the session forgotten on this device and the student sent to Welcome.
 */
export default function DeleteAccount() {
  const navigate = useNavigate()
  const [isOpen, setIsOpen] = useState(false)
  const [sheetKey, setSheetKey] = useState(0)

  const open = () => {
    setSheetKey(key => key + 1)
    setIsOpen(true)
  }

  const handleDeleted = async () => {
    await signOutLocally()
    navigate('/welcome', { replace: true })
  }

  return (
    <div className="space-y-3">
      <p className="text-body text-ink-soft">
        Delete your CertPath account and all the information saved to it. You can't undo this.
      </p>
      <button
        type="button"
        onClick={open}
        className="pressable inline-flex items-center gap-2 rounded-full bg-danger-soft px-4 py-2.5 text-sm font-semibold text-danger hover:bg-danger/15"
      >
        <Trash2 size={16} aria-hidden="true" />
        Delete account
      </button>
      <DeleteAccountSheet key={sheetKey} isOpen={isOpen} onClose={() => setIsOpen(false)} onDeleted={handleDeleted} />
    </div>
  )
}

function DeleteAccountSheet({ isOpen, onClose, onDeleted }) {
  const [typed, setTyped] = useState('')
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState(null)
  const confirmed = isDeleteConfirmed(typed)

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!confirmed || isDeleting) return
    setIsDeleting(true)
    setError(null)
    const { error: deleteError } = await deleteAccount()
    if (deleteError) {
      setIsDeleting(false)
      setError(deleteAccountErrorMessage(deleteError))
      return
    }
    await onDeleted()
  }

  return (
    <Sheet isOpen={isOpen} onClose={isDeleting ? () => {} : onClose} labelledBy="delete-account-title" describedBy="delete-account-intro">
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <h2 id="delete-account-title" className="text-headline text-ink">Delete your account?</h2>
        <div id="delete-account-intro" className="space-y-2 text-body text-ink-muted">
          <p>This will permanently delete:</p>
          <ul className="list-disc space-y-1 pl-5">
            {WHAT_GOES.map(item => <li key={item}>{item}</li>)}
          </ul>
          <p>You can't undo this. Settings saved only on this device, like your theme, will stay there.</p>
        </div>
        <div>
          <label htmlFor="delete-account-confirm" className="app-label">Type {DELETE_CONFIRM_WORD} to confirm</label>
          <input
            id="delete-account-confirm"
            type="text"
            value={typed}
            onChange={event => setTyped(event.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="app-field"
            data-autofocus
          />
        </div>
        <FormAlert>{error}</FormAlert>
        <div className="flex flex-col-reverse gap-2 sm:flex-row">
          <button type="button" onClick={onClose} disabled={isDeleting} className="app-button-secondary flex-1 disabled:opacity-60">Cancel</button>
          <button
            type="submit"
            disabled={!confirmed || isDeleting}
            className="pressable inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-danger-fill px-4 py-2.5 text-sm font-semibold text-on-tint hover:bg-danger-fill/90 disabled:opacity-50"
          >
            {isDeleting && <Loader2 size={16} aria-hidden="true" className="animate-spin" />}
            {isDeleting ? 'Deleting…' : 'Delete account'}
          </button>
        </div>
      </form>
    </Sheet>
  )
}

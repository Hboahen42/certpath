import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LoadingScreen } from '../components/ui/StatusScreen'
import { mapCallbackError } from '../features/auth/authErrors'
import { consumeReturnTo } from '../features/auth/returnTo'
import { getBrowserStorage } from '../features/greeting/greetingSession'
import { resetGreeting } from '../hooks/useGreeting'
import { getSession } from '../services/authService'

const NOT_FINISHED = "We couldn't finish signing you in on this browser. If you just confirmed your email, sign in below."

/**
 * /auth/callback: where Google and email-confirmation links return. supabase-js swaps the
 * URL's `code` for a session while the page loads (getSession waits for that). Success is an explicit
 * sign-in, so the greeting rotates here. RequireOnboarding then sends new students to /onboarding, which
 * saves their Get started answers.
 */
export default function AuthCallbackPage() {
  const navigate = useNavigate()
  // Read the URL once, on mount: after the first navigate() it's already /sign-in, and React's
  // development double-run of effects would otherwise see no error and overwrite the message.
  const [errorMessage] = useState(() => mapCallbackError(window.location.search, window.location.hash))

  useEffect(() => {
    let active = true
    if (errorMessage) {
      navigate('/sign-in', { replace: true, state: { notice: { tone: 'error', text: errorMessage } } })
      return undefined
    }

    getSession().then(({ data }) => {
      if (!active) return
      if (data?.session) {
        resetGreeting()
        navigate(consumeReturnTo(getBrowserStorage('sessionStorage')) ?? '/', { replace: true })
      } else {
        // No code verifier here (link opened in another browser) or the code was already used.
        navigate('/sign-in', { replace: true, state: { notice: { tone: 'info', text: NOT_FINISHED } } })
      }
    })
    return () => { active = false }
  }, [navigate, errorMessage])

  return <LoadingScreen label="Signing you in" />
}

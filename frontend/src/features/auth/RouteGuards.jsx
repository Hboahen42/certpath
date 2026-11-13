import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { ErrorScreen, LoadingScreen } from '../../components/ui/StatusScreen'
import { useAuth } from '../../hooks/useAuth'
import { sanitizeReturnTo } from './returnTo'

/*
 * Route guards (layout routes; render <Outlet /> when allowed). While the session or profile is being
 * read they show a loading screen, so signed-in students never see a flash of the sign-in page.
 */

const currentPath = (location) => `${location.pathname}${location.search}${location.hash}`

/** Signed-out visitors go to /welcome; the page they wanted is passed along as state.from. */
export function RequireAuth() {
  const { loading, user } = useAuth()
  const location = useLocation()
  if (loading) return <LoadingScreen />
  if (!user) return <Navigate to="/welcome" replace state={{ from: currentPath(location) }} />
  return <Outlet />
}

/** Signed in but onboarding not finished -> /onboarding (inside RequireAuth). */
export function RequireOnboarding() {
  const { profile, profileStatus, refreshProfile } = useAuth()
  const location = useLocation()
  if (profileStatus === 'loading' || profileStatus === 'none') return <LoadingScreen />
  if (profileStatus === 'error') {
    return (
      <ErrorScreen
        title="Couldn't load your profile"
        message="Check your connection and try again."
        onRetry={refreshProfile}
      />
    )
  }
  if (!profile?.onboardedAt) return <Navigate to="/onboarding" replace state={{ from: currentPath(location) }} />
  return <Outlet />
}

/** Welcome, Get started, sign-in, forgot password: signed-in students go where they were heading, or home. */
export function PublicOnly() {
  const { loading, user } = useAuth()
  const location = useLocation()
  if (loading) return <LoadingScreen />
  if (user) return <Navigate to={sanitizeReturnTo(location.state?.from) ?? '/'} replace />
  return <Outlet />
}

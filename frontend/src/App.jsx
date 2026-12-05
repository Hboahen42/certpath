import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import AppLayout from './components/layout/AppLayout'
import AuthProvider from './features/auth/AuthProvider'
import { PublicOnly, RequireAuth, RequireOnboarding } from './features/auth/RouteGuards'
import SchedulePage from './pages/SchedulePage'
import CertificationsPage from './pages/CertificationsPage'
import SettingsPage from './pages/SettingsPage'
import SignInPage from './pages/SignInPage'
import WelcomePage from './pages/WelcomePage'
import GetStartedPage from './pages/GetStartedPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import UpdatePasswordPage from './pages/UpdatePasswordPage'
import AuthCallbackPage from './pages/AuthCallbackPage'
import OnboardingPage from './pages/OnboardingPage'

/*
 * Routes:
 *   signed out only   /welcome, /get-started (questions, then create the account), /sign-in, /forgot-password
 *   anyone            /auth/callback (Google + email links), /update-password (reset links)
 *   signed in         /onboarding (saves the Get started answers, or asks them if there are none)
 *   signed in + onboarded   / (Schedule), /certifications, /settings
 */
function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route element={<PublicOnly />}>
            <Route path="/welcome" element={<WelcomePage />} />
            <Route path="/get-started" element={<GetStartedPage />} />
            <Route path="/sign-in" element={<SignInPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          </Route>
          <Route path="/sign-up" element={<Navigate to="/get-started" replace />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="/update-password" element={<UpdatePasswordPage />} />

          <Route element={<RequireAuth />}>
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route element={<RequireOnboarding />}>
              <Route element={<AppLayout />}>
                <Route path="/" element={<SchedulePage />} />
                <Route path="/certifications" element={<CertificationsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App

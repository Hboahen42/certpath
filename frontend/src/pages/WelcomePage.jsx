import { Link, useLocation } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import BrandMark from '../components/ui/BrandMark'
import SchedulePreview from '../components/flow/SchedulePreview'

/**
 * First screen for signed-out visitors: what CertPath does, one "Get started" button (onboarding, which
 * ends by creating the account) and a quiet "Already have an account? Sign in" under it.
 * A page the visitor tried to open is passed along in router state, so they land there afterwards.
 */
export default function WelcomePage() {
  const location = useLocation()
  const carry = location.state?.from ? { from: location.state.from } : undefined

  return (
    <div className="flex min-h-[100dvh] flex-col bg-canvas px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))] sm:px-8">
      <header className="mx-auto w-full max-w-5xl">
        <BrandMark size="lg" />
      </header>

      <main className="mx-auto grid w-full max-w-5xl flex-1 grid-rows-[1fr_auto] items-center gap-6 lg:grid-cols-2 lg:grid-rows-1 lg:gap-16">
        <div className="flex justify-center lg:order-2">
          <div className="w-full animate-pop-in">
            <SchedulePreview />
          </div>
        </div>

        <div className="mx-auto w-full max-w-[460px] lg:mx-0 lg:order-1">
          <h1 className="text-[2.5rem] font-bold leading-[1.02] tracking-[-0.035em] text-ink sm:text-[3.25rem]">
            Your semester,
            <br />
            sorted.
          </h1>
          <p className="mt-4 max-w-sm text-[1.0625rem] leading-relaxed text-ink-muted">
            Build your class schedule, catch conflicts before they happen, and see which certifications your
            courses are leading to.
          </p>

          <div className="mt-8 space-y-5 lg:mt-10">
            <Link to="/get-started" state={carry} className="flow-cta group">
              Get started
              <ArrowRight size={19} strokeWidth={2.4} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
            </Link>
            <p className="text-center text-body text-ink-muted lg:text-left">
              Already have an account?{' '}
              <Link to="/sign-in" state={carry} className="flow-link">Sign in</Link>
            </p>
          </div>
        </div>
      </main>
    </div>
  )
}

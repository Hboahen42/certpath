import { Award, CheckCircle2 } from 'lucide-react'
import { AI_PROVIDERS } from '../../features/certifications/aiProviders'

const BENEFITS = [
  'Cards that show how close you are to each certification',
  'A chat to ask what to study next',
  'Your key is encrypted and only used for your requests',
]

/**
 * Shown instead of recommendations until the student adds their own Claude or ChatGPT key (no key, no AI).
 *   onAddKey  opens AI settings
 */
export default function KeyRequired({ onAddKey }) {
  return (
    <section
      aria-labelledby="key-required-title"
      className="mx-auto flex max-w-xl flex-col items-center gap-4 rounded-card border border-line bg-surface px-5 py-8 text-center shadow-sm sm:px-8"
    >
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
        <Award size={26} strokeWidth={1.9} aria-hidden="true" />
      </span>
      <h2 id="key-required-title" className="text-title text-ink">Get certification recommendations</h2>
      <p className="text-body text-ink-soft">
        CertPath uses AI to match the courses on your plan to certifications like Security+ or AWS, and answers your
        questions about them. To turn it on, add your own Claude or ChatGPT API key.
      </p>
      <ul className="flex w-full flex-col gap-2.5 text-left text-body text-ink">
        {BENEFITS.map(benefit => (
          <li key={benefit} className="flex items-start gap-2.5">
            <CheckCircle2 size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-accent" />
            {benefit}
          </li>
        ))}
      </ul>
      <button type="button" onClick={onAddKey} className="app-button-primary mt-1 w-full">
        Add Claude or ChatGPT key
      </button>
      <p className="text-footnote text-ink-muted">
        How do I get a key?{' '}
        {AI_PROVIDERS.map((provider, index) => (
          <span key={provider.id}>
            {index > 0 && ' or '}
            <a href={provider.keyHelpUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-accent underline-offset-2 hover:underline">
              {provider.console}
            </a>
          </span>
        ))}
      </p>
      <p className="text-caption text-ink-muted">
        Requests are billed to your own account with the provider. Some providers need billing set up before a key works.
      </p>
    </section>
  )
}

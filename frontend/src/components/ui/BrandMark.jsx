import { GraduationCap } from 'lucide-react'

/** CertPath logo: icon tile + wordmark. Not a heading; each page's own title is its h1. */
export default function BrandMark({ size = 'md' }) {
  const isLarge = size === 'lg'
  return (
    <span className="flex items-center gap-2.5">
      <span className={`flex items-center justify-center rounded-row bg-accent-soft text-accent ${isLarge ? 'h-10 w-10' : 'h-8 w-8'}`}>
        <GraduationCap size={isLarge ? 22 : 18} strokeWidth={1.8} aria-hidden="true" />
      </span>
      <span className="text-headline text-ink">CertPath</span>
    </span>
  )
}

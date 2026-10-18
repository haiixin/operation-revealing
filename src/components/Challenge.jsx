import { MagnifyingGlass } from '@phosphor-icons/react'

// Shared frame for every mini-game, so challenge screens look distinct from story screens.
// `feedback` is announced to screen readers; `tone` colors it as an error or success.
export default function Challenge({ title, children, feedback, tone = 'error' }) {
  return (
    <section className="rounded-md border-2 border-dashed border-blood/60 bg-ink-900 p-4" aria-label={title}>
      <h2 className="flex items-center gap-2 font-mono text-sm uppercase tracking-widest text-blood-text">
        <MagnifyingGlass size={18} weight="bold" aria-hidden="true" />
        {title}
      </h2>
      <div className="mt-4 flex flex-col gap-4">{children}</div>
      <p role="status" className={`mt-3 min-h-6 leading-relaxed ${tone === 'error' ? 'text-blood-text' : 'text-bone'}`}>
        {feedback}
      </p>
    </section>
  )
}

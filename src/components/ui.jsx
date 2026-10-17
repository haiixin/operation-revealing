import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Detective, Timer } from '@phosphor-icons/react'

// Replaceable placeholder mascot (final art TBD). Swap the icon badge for an <img> later.
export function Mascot({ children, i = 0 }) {
  return (
    <div className="rise flex items-end gap-3" style={{ '--i': i }} role="group" aria-label="Mascot says">
      <div className="grid size-14 shrink-0 place-items-center rounded-md border border-ink-700 bg-ink-800 text-blood-text">
        <Detective size={34} weight="duotone" aria-hidden="true" />
      </div>
      <p className="rounded-md border border-ink-700 border-l-2 border-l-blood bg-ink-900 p-4 leading-relaxed">{children}</p>
    </div>
  )
}

// Large touch target (56px). Renders a Link when `to` is given.
export function Button({ to, variant = 'primary', className = '', ...props }) {
  const cls = `inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-md px-5 font-semibold transition active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone ${
    variant === 'primary' ? 'bg-blood text-white active:bg-[#a82c26]' : 'border border-ink-700 text-bone active:bg-ink-800'
  } ${className}`
  return to ? <Link to={to} className={cls} {...props} /> : <button className={cls} {...props} />
}

const PAUSE_MS = 2000

// Button that stays invisible (but keeps its space) for a pause after mounting, so the text above can sink in.
export function DelayedButton(props) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setReady(true), PAUSE_MS)
    return () => clearTimeout(t)
  }, [])
  return <Button {...props} className={ready ? 'rise' : 'invisible'} tabIndex={ready ? 0 : -1} aria-hidden={!ready} />
}

export function Screen({ title, children, className = '' }) {
  return (
    <main className={`mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-4 pb-10 pt-8 ${className}`}>
      {title && <h1 className="rise text-3xl font-bold leading-tight tracking-tight">{title}</h1>}
      {children}
    </main>
  )
}

// Accent-edged block for riddles, clues and instructions.
export function Note({ icon: Icon, title, children, i = 0 }) {
  return (
    <section className="rise rounded-md border border-ink-700 bg-ink-900 p-4" style={{ '--i': i }}>
      <h2 className="flex items-center gap-2 font-semibold text-blood-text">
        {Icon && <Icon size={20} weight="bold" aria-hidden="true" />}
        {title}
      </h2>
      <div className="mt-2 leading-relaxed">{children}</div>
    </section>
  )
}

// Elapsed time from a persisted start timestamp, so refresh doesn't reset it.
export function Stopwatch({ startedAt }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!startedAt) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [startedAt])
  const s = startedAt ? Math.max(0, Math.floor((now - startedAt) / 1000)) : 0
  const pad = (n) => String(n).padStart(2, '0')
  return (
    <span className="inline-flex items-center gap-1.5 font-mono tabular-nums text-fog" aria-label="Time elapsed">
      <Timer size={18} aria-hidden="true" />
      {pad(Math.floor(s / 3600))}:{pad(Math.floor(s / 60) % 60)}:{pad(s % 60)}
    </span>
  )
}

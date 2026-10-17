import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

// Replaceable placeholder mascot (final art TBD). Swap the emoji for an <img> later.
export function Mascot({ children }) {
  return (
    <div className="flex items-start gap-3" role="group" aria-label="Mascot says">
      <div className="bob text-5xl select-none" aria-hidden="true">🕵️</div>
      <p className="relative rounded-2xl rounded-tl-none bg-paper text-ink p-4 text-base leading-snug shadow">{children}</p>
    </div>
  )
}

// Large touch target (min 48px). Renders a Link when `to` is given.
export function Button({ to, variant = 'primary', className = '', ...props }) {
  const cls = `inline-flex min-h-12 items-center justify-center rounded-xl px-5 py-3 font-bold transition active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brass ${
    variant === 'primary' ? 'bg-brass text-ink' : 'border border-paper/40 text-paper'
  } ${className}`
  return to ? <Link to={to} className={cls} {...props} /> : <button className={cls} {...props} />
}

export function Screen({ title, children }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col gap-5 px-4 py-6">
      {title && <h1 className="text-2xl font-extrabold tracking-tight text-brass">{title}</h1>}
      {children}
    </main>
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
    <span className="font-mono tabular-nums" aria-label="Time elapsed">
      {pad(Math.floor(s / 3600))}:{pad(Math.floor(s / 60) % 60)}:{pad(s % 60)}
    </span>
  )
}

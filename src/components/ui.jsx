import { Children, createContext, useCallback, useContext, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Detective, Timer } from '@phosphor-icons/react'

const PAUSE_MS = 2000 // wait after an item finishes before the next one appears
const CHAR_MS = 30

// Items on a Screen appear in order: item `i` shows once the previous one has finished (i=1 shows at once).
const SequenceContext = createContext({ current: Infinity, finish: () => {} })

// Returns whether item `i` is visible and a callback to call when it is done, which unlocks item i+1 after PAUSE_MS.
function useSlot(i) {
  const { current, finish } = useContext(SequenceContext)
  return [current >= i, useCallback(() => finish(i), [finish, i])]
}

// Static items count as finished as soon as they appear.
function useStaticSlot(i) {
  const [shown, done] = useSlot(i)
  useEffect(() => {
    if (shown) done()
  }, [shown, done])
  return shown
}

// Typewriter for a slot: reveals `text` char by char (instantly under reduced motion), then finishes the slot.
// With text=null (non-text content) it just shows and finishes at once. Returns [shown, typed part, untyped rest].
function useTypewriter(i, text, charMs = CHAR_MS) {
  const [shown, done] = useSlot(i)
  const [count, setCount] = useState(0)
  useEffect(() => {
    if (!shown) return
    if (text == null || charMs === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCount(Infinity)
      done()
      return
    }
    let n = 0
    const t = setInterval(() => {
      setCount(++n)
      if (n >= text.length) {
        clearInterval(t)
        done()
      }
    }, charMs)
    return () => clearInterval(t)
  }, [shown, text, done, charMs])
  return [shown, text?.slice(0, count) ?? '', text?.slice(count) ?? '']
}

// Joins plain-text children into a string; returns null if any child is markup.
const plainText = (children) => {
  const parts = Children.toArray(children)
  return parts.every((c) => typeof c === 'string' || typeof c === 'number') ? parts.join('') : null
}

// Typed text that keeps its final size: the untyped rest is invisible, and screen readers get the full text at once.
function Typed({ text, typed, rest }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {typed}
        <span className="invisible">{rest}</span>
      </span>
    </>
  )
}

// Typed plain text for use inside other markup, outside a Screen's sequence. charMs={0} shows it at once.
export function TypedText({ children, charMs }) {
  const text = plainText(children) ?? ''
  const [, typed, rest] = useTypewriter(1, text, charMs)
  return <Typed text={text} typed={typed} rest={rest} />
}

// Replaceable placeholder mascot (final art TBD). Swap the icon badge for an <img> later.
// Children must be plain text.
export function Mascot({ children, i = 1 }) {
  const text = plainText(children) ?? ''
  const [shown, typed, rest] = useTypewriter(i, text)
  return (
    <div className={`${shown ? 'rise' : 'invisible'} flex items-end gap-3`} role="group" aria-label="Mascot says">
      <div className="grid size-14 shrink-0 place-items-center rounded-md border border-ink-700 bg-ink-800 text-blood-text">
        <Detective size={34} weight="duotone" aria-hidden="true" />
      </div>
      <p className="rounded-md border border-ink-700 border-l-2 border-l-blood bg-ink-900 p-4 leading-relaxed">
        <Typed text={text} typed={typed} rest={rest} />
      </p>
    </div>
  )
}

// Large touch target (56px). Renders a Link when `to` is given.
export function Button({ to, variant = 'primary', className = '', ...props }) {
  const cls = `inline-flex min-h-14 w-full items-center justify-center gap-2 rounded-md px-5 font-semibold transition-colors active:translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone ${
    variant === 'primary' ? 'bg-blood text-white active:bg-[#a82c26]' : 'border border-ink-700 text-bone active:bg-ink-800'
  } ${className}`
  return to ? <Link to={to} className={cls} {...props} /> : <button className={cls} {...props} />
}

// Next-step button: invisible (but keeps its space) until its turn, then pinned to the bottom of the screen.
export function DelayedButton({ i = 2, ...props }) {
  const ready = useStaticSlot(i)
  return (
    <div className="fixed inset-x-0 bottom-0 z-10 mx-auto w-full max-w-md px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <Button {...props} className={ready ? 'rise' : 'invisible'} tabIndex={ready ? 0 : -1} aria-hidden={!ready} />
    </div>
  )
}

// Same for arbitrary content (forms, button groups). `invisible` also removes it from tab order until ready.
export function Delayed({ i = 2, children }) {
  const ready = useStaticSlot(i)
  return <div className={ready ? 'rise' : 'invisible'} aria-hidden={!ready}>{children}</div>
}

// Wrap in a `key` that changes when the screen's content changes, so the sequence restarts.
export function Screen({ title, children, className = '' }) {
  const [current, setCurrent] = useState(1)
  const finish = useCallback((i) => setTimeout(() => setCurrent((c) => Math.max(c, i + 1)), PAUSE_MS), [])
  return (
    <main className={`mx-auto flex min-h-dvh w-full max-w-md flex-col gap-6 px-4 pb-28 pt-8 ${className}`}>
      {title && <h1 className="rise text-3xl font-bold leading-tight tracking-tight">{title}</h1>}
      <SequenceContext.Provider value={{ current, finish }}>{children}</SequenceContext.Provider>
    </main>
  )
}

// Accent-edged block for riddles, clues and instructions. Plain-text children are typed out; markup appears at once.
export function Note({ icon: Icon, title, children, i = 1, charMs }) {
  const text = plainText(children)
  const [shown, typed, rest] = useTypewriter(i, text, charMs)
  return (
    <section className={`${shown ? 'rise' : 'invisible'} rounded-md border border-ink-700 bg-ink-900 p-4`} aria-hidden={!shown}>
      <h2 className="flex items-center gap-2 font-semibold text-blood-text">
        {Icon && <Icon size={20} weight="bold" aria-hidden="true" />}
        {title}
      </h2>
      <div className="mt-2 leading-relaxed">{text == null ? children : <Typed text={text} typed={typed} rest={rest} />}</div>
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

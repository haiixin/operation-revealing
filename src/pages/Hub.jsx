import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle, Fingerprint, Lock, MagnifyingGlass, MapPin, SkipForward } from '@phosphor-icons/react'
import { Button, Stopwatch, TypedText } from '../components/ui.jsx'
import { useGame } from '../game/GameContext.jsx'
import { useAuth } from '../auth/PlayerAuth.jsx'
import { CHECKPOINTS, FINAL_DESTINATION } from '../config/checkpoints.js'

const STATUS = {
  locked: { label: 'Locked', Icon: Lock, tone: 'border-ink-700 text-fog' },
  available: { label: 'Next stop', Icon: MapPin, tone: 'border-blood bg-blood/15 text-blood-text' },
  in_progress: { label: 'In progress', Icon: MagnifyingGlass, tone: 'border-blood bg-blood/15 text-blood-text' },
  skipped: { label: 'Skipped', Icon: SkipForward, tone: 'border-ink-700 text-fog' },
  completed: { label: 'Solved', Icon: CheckCircle, tone: 'border-bone/40 text-bone' },
}

// Julian's is the last row of the case file, but it is a destination, not a scanned checkpoint.
const FINAL_STATUS = { ready_for_reveal: 'available', finished: 'completed' }

// The unveil animation plays once per game on this device; afterwards the location is simply shown.
// shortcut: remembered in localStorage, so a new device or cleared site data replays it; store it in the database if that matters.
function useFirstTimeOnly(key) {
  const [first] = useState(() => {
    try { return !localStorage.getItem(key) } catch { return true }
  })
  useEffect(() => {
    try { localStorage.setItem(key, '1') } catch { /* private mode: it just replays next time */ }
  }, [key])
  return first
}

function FinalRow({ status, n, startedAt }) {
  const { label, Icon, tone } = STATUS[status] ?? STATUS.locked // an unknown status must never blank the page
  const animate = useFirstTimeOnly(`final-unveiled-${startedAt}`)
  return (
    <li className="rise grid grid-cols-[2.5rem_1fr] gap-4" style={{ '--i': n - 1 }}>
      <span className={`grid size-10 place-items-center rounded-md border ${tone}`}>
        <Icon size={22} weight={status === 'completed' ? 'fill' : 'bold'} aria-hidden="true" />
      </span>
      <div>
        <p className="font-mono text-sm text-fog">Checkpoint {n}: {label}</p>
        {status === 'locked' ? (
          <span role="img" aria-label="Location redacted" className="mt-2 block h-6 w-44 rounded-md bg-ink-700" />
        ) : (
          <>
            <h2 className="mt-1 text-xl font-semibold">
              <TypedText charMs={animate ? 140 : 0}>{FINAL_DESTINATION.name}</TypedText>
            </h2>
            {status === 'available' && (
              <p className="mt-3 border-l-2 border-blood pl-3 leading-relaxed">“{FINAL_DESTINATION.riddle}”</p>
            )}
          </>
        )}
      </div>
    </li>
  )
}

export default function Hub() {
  const { state } = useGame()
  const { signOut } = useAuth()
  const finalStatus = FINAL_STATUS[state.gameStatus] ?? 'locked'
  const total = CHECKPOINTS.length + 1
  return (
    <main className="mx-auto min-h-dvh w-full max-w-md px-4 pb-10">
      <header className="sticky top-0 flex items-center justify-between bg-ink-950/90 py-4 backdrop-blur">
        <h1 className="text-2xl font-bold tracking-tight">Case file</h1>
        <Stopwatch startedAt={state.startedAt} />
      </header>
      <p className="text-fog">Detective {state.name}</p>

      <ol className="mt-6">
        {CHECKPOINTS.map((c, idx) => {
          const { status } = state.checkpoints[c.id]
          const { label, Icon, tone } = STATUS[status] ?? STATUS.locked // an unknown status must never blank the page
          const named = status === 'in_progress' || status === 'completed' || status === 'skipped' // name stays hidden until the tag is scanned
          return (
            <li key={c.id} className="rise grid grid-cols-[2.5rem_1fr] gap-4" style={{ '--i': idx }}>
              <div className="flex flex-col items-center">
                <span className={`grid size-10 place-items-center rounded-md border ${tone}`}>
                  <Icon size={22} weight={status === 'completed' ? 'fill' : 'bold'} aria-hidden="true" />
                </span>
                <span className="mt-2 w-px flex-1 bg-ink-700" />
              </div>
              <div className="pb-8">
                <p className="font-mono text-sm text-fog">Checkpoint {c.id}: {label}</p>
                {named ? (
                  <h2 className="mt-1 text-xl font-semibold">{c.name}</h2>
                ) : (
                  <span role="img" aria-label="Location redacted" className="mt-2 block h-6 w-44 rounded-md bg-ink-700" />
                )}
                {c.riddle && (status === 'available' || status === 'in_progress') && (
                  <p className="mt-3 border-l-2 border-blood pl-3 leading-relaxed">“{c.riddle}”</p>
                )}
                {status === 'completed' && c.clue && (
                  <p className="mt-3 flex gap-2 rounded-md border border-ink-700 bg-ink-900 p-3 leading-relaxed">
                    <Fingerprint size={22} className="mt-0.5 shrink-0 text-blood-text" aria-hidden="true" />
                    {c.clue}
                  </p>
                )}
                {status === 'in_progress' && <Button to={`/checkpoint/${c.id}`} className="mt-4">Resume challenge</Button>}
                {status === 'completed' && (
                  <Link to={`/checkpoint/${c.id}`} className="mt-3 inline-flex min-h-11 items-center text-fog underline">Revisit</Link>
                )}
              </div>
            </li>
          )
        })}
        <FinalRow status={finalStatus} n={total} startedAt={state.startedAt} />
      </ol>

      {import.meta.env.DEV && (
        <div className="mt-10 flex flex-col gap-3 border-t border-ink-700 pt-4 font-mono text-xs text-fog">
          <Link to="/scan/bogus" className="underline">DEV: scan invalid tag</Link>
          <button onClick={signOut} className="text-left underline">DEV: sign out</button>
        </div>
      )}
    </main>
  )
}

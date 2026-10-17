import { Link } from 'react-router-dom'
import { Button, Screen, Stopwatch } from '../components/ui.jsx'
import { useGame } from '../game/GameContext.jsx'
import { CHECKPOINTS } from '../config/checkpoints.js'

const LABEL = { locked: '🔒 Locked', available: '📍 Next stop', in_progress: '🔎 In progress', completed: '✅ Solved' }

export default function Hub() {
  const { state, resetSession } = useGame()
  return (
    <Screen title="Case file">
      <div className="flex items-center justify-between text-sm">
        <span>Detective {state.name}</span>
        <Stopwatch startedAt={state.startedAt} />
      </div>

      <ol className="flex flex-col gap-3">
        {CHECKPOINTS.map((c) => {
          const { status } = state.checkpoints[c.id]
          const open = status !== 'locked'
          return (
            <li key={c.id} className={`rounded-2xl border p-4 ${open ? 'border-brass/60' : 'border-paper/15 opacity-60'}`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold">{open ? c.name : `Stop ${c.id}: ???`}</h2>
                <span className="text-sm">{LABEL[status]}</span>
              </div>
              {c.riddle && (status === 'available' || status === 'in_progress') && <p className="mt-2 italic">“{c.riddle}”</p>}
              {status === 'completed' && c.clue && <p className="mt-2">🗝️ Clue: {c.clue}</p>}
              {status === 'in_progress' && <Button to={`/checkpoint/${c.id}`} className="mt-3 w-full">Resume challenge</Button>}
              {status === 'completed' && <Link to={`/checkpoint/${c.id}`} className="mt-2 inline-block underline">Revisit</Link>}
              {/* Stand-in for tapping the physical NFC tag; real tags open /scan/:token directly. */}
              {import.meta.env.DEV && status !== 'locked' && (
                <Link to={`/scan/${c.demoToken}`} className="mt-2 block text-xs text-brass underline">DEV: simulate scan</Link>
              )}
            </li>
          )
        })}
      </ol>

      {state.gameStatus === 'ready_for_reveal' && <Button to="/final">Go to the final destination</Button>}

      {import.meta.env.DEV && (
        <div className="mt-2 flex flex-col gap-2 border-t border-paper/15 pt-3 text-xs">
          <Link to="/scan/uu-mustang-demo" className="underline">DEV: scan out-of-order tag (UU Mustang)</Link>
          <Link to="/scan/bogus" className="underline">DEV: scan invalid tag</Link>
          <button onClick={resetSession} className="text-left underline">DEV: reset session</button>
        </div>
      )}
    </Screen>
  )
}

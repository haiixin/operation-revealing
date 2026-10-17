import { Navigate, useParams } from 'react-router-dom'
import { Button, Mascot, Screen } from '../components/ui.jsx'
import { useGame } from '../game/GameContext.jsx'
import { CHECKPOINTS } from '../config/checkpoints.js'

export default function Checkpoint() {
  const id = Number(useParams().id)
  const { state, complete } = useGame()
  const cp = CHECKPOINTS.find((c) => c.id === id)
  const status = state.checkpoints[id]?.status

  // Unknown, locked, or merely "available" (not yet scanned) checkpoints can't be opened by URL.
  if (!cp || !['in_progress', 'completed'].includes(status)) return <Navigate to="/hub" replace />

  const next = CHECKPOINTS.find((c) => c.id === id + 1)

  if (status === 'completed') {
    return (
      <Screen title={`${cp.name}: solved`}>
        {cp.clue && <Mascot>Clue unlocked: {cp.clue}</Mascot>}
        {next && (
          <section className="rounded-2xl border border-brass/50 p-4">
            <h2 className="font-bold text-brass">Next lead</h2>
            <p className="mt-2 italic">“{next.riddle}”</p>
          </section>
        )}
        <Button to={state.gameStatus === 'ready_for_reveal' ? '/final' : '/hub'}>Back to case file</Button>
      </Screen>
    )
  }

  return (
    <Screen title={cp.name}>
      <Mascot>Tag verified. The challenge for this stop is coming soon.</Mascot>
      {/* Phase 2 replaces this block with the real mini-game. */}
      {import.meta.env.DEV && <Button onClick={() => complete(id)}>DEV: mark challenge complete</Button>}
    </Screen>
  )
}

import { Navigate } from 'react-router-dom'
import { Button, Mascot, Screen } from '../components/ui.jsx'
import { useGame } from '../game/GameContext.jsx'
import { FINAL_DESTINATION } from '../config/checkpoints.js'

// Deliberately shows no identity: the reveal happens in person.
export default function Final() {
  const { state } = useGame()
  if (!['ready_for_reveal', 'finished'].includes(state.gameStatus)) return <Navigate to="/hub" replace />
  return (
    <Screen title="Case closed (almost)">
      <Mascot>
        Investigation complete! Your mysterious Big is waiting at {FINAL_DESTINATION.name} ({FINAL_DESTINATION.hint}).
        No spoilers from me.
      </Mascot>
      <Button to="/hub" variant="ghost">Back to case file</Button>
    </Screen>
  )
}

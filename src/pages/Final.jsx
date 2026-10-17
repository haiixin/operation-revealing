import { Navigate } from 'react-router-dom'
import { MapPin } from '@phosphor-icons/react'
import { DelayedButton, Mascot, Note, Screen } from '../components/ui.jsx'
import { useGame } from '../game/GameContext.jsx'
import { FINAL_DESTINATION } from '../config/checkpoints.js'

// Deliberately shows no identity: the reveal happens in person.
export default function Final() {
  const { state } = useGame()
  if (!['ready_for_reveal', 'finished'].includes(state.gameStatus)) return <Navigate to="/hub" replace />
  return (
    <Screen title="The trail ends here">
      <Mascot i={1}>Investigation complete. Your mysterious Big is waiting for you. No spoilers from me.</Mascot>
      <Note icon={MapPin} title="Final destination" i={2}>
        <span className="text-2xl font-bold">{FINAL_DESTINATION.name}</span>
        <br />
        {FINAL_DESTINATION.hint}
      </Note>
      <DelayedButton i={3} to="/hub" variant="ghost">Back to case file</DelayedButton>
    </Screen>
  )
}

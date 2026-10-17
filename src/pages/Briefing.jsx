import { Button, Mascot, Screen } from '../components/ui.jsx'
import { useGame } from '../game/GameContext.jsx'

export default function Briefing() {
  const { state } = useGame()
  return (
    <Screen title="Mission briefing">
      <Mascot>
        Detective {state.name}, your Big has left a trail across campus. Visit each landmark, tap or scan the tag
        there, and solve the challenge to earn a clue. Four stops, then the big reveal.
      </Mascot>
      <section className="rounded-2xl border border-brass/50 p-4">
        <h2 className="font-bold text-brass">Your first step</h2>
        <p className="mt-2">You're already at the Baker Einstein Statue. Scan the NFC tag here to begin.</p>
      </section>
      <Button to="/hub">Accept mission</Button>
    </Screen>
  )
}

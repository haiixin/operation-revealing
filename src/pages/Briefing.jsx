import { DeviceMobile } from '@phosphor-icons/react'
import { DelayedButton, Mascot, Note, Screen } from '../components/ui.jsx'
import { useGame } from '../game/GameContext.jsx'

export default function Briefing() {
  const { state } = useGame()
  return (
    <Screen title="Mission briefing">
      <Mascot i={1}>
        Detective {state.name}, your Big left a trail across campus. At each stop, scan the tag, beat the challenge and
        keep the clue. Four stops, then the final reveal.
      </Mascot>
      <Note icon={DeviceMobile} title="Your first step" i={2}>
        You're already at the Baker Einstein Statue. Hold your phone to the NFC tag here to begin.
      </Note>
      <DelayedButton i={3} to="/hub">Accept mission</DelayedButton>
    </Screen>
  )
}

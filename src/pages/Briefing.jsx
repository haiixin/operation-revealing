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
      <Mascot i={2}>
        Please also take the NFC tags with you before you take off to the next location.
      </Mascot>
      <Note icon={DeviceMobile} title="Your first step" i={3}>
        You're already at the Baker Einstein Statue. Hold your phone to the NFC tag here to begin.
      </Note>
      <DelayedButton i={4} to="/hub">Accept mission</DelayedButton>
    </Screen>
  )
}

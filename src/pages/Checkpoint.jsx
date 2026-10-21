import { useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { Fingerprint, MapPin } from '@phosphor-icons/react'
import { Button, Delayed, DelayedButton, Mascot, Note, Screen } from '../components/ui.jsx'
import { useGame } from '../game/GameContext.jsx'
import DecoderDetective from '../components/DecoderDetective.jsx'
import Captcha from '../components/Captcha.jsx'
import ShakeChallenge from '../components/ShakeChallenge.jsx'
import GuessList from '../components/GuessList.jsx'
import { CHECKPOINTS, FINAL_DESTINATION } from '../config/checkpoints.js'

// Playable mini-games by checkpoint id. Others still show a placeholder until their milestone.
const CHALLENGES = {
  1: { Game: DecoderDetective, intro: 'Tag verified. Somebody encrypted this message. Luckily, we have a key to help us decode the message.' },
  2: { Game: Captcha, intro: 'Tag verified. Are you a human? Are you my little? You must complete this Captcha to proceed.' }, // checks its own answer via useGame
  3: { Game: ShakeChallenge, intro: 'Tag verified. Remember to always shake 17 times! Yes, that is the task for this checkpoint.' },
  4: { Game: GuessList, intro: 'Tag verified. Do you even have any idea who your big is? It is time to place your bets. Enter your guess here below.' }, // saves via useGame
}

export default function Checkpoint() {
  const id = Number(useParams().id)
  const { state, complete } = useGame()
  const cp = CHECKPOINTS.find((c) => c.id === id)
  const status = state.checkpoints[id]?.status
  const [showNext, setShowNext] = useState(false) // clue first, then the next location's riddle

  // Unknown, locked, or merely "available" (not yet scanned) checkpoints can't be opened by URL.
  if (!cp || !['in_progress', 'completed'].includes(status)) return <Navigate to="/hub" replace />

  const next = CHECKPOINTS.find((c) => c.id === id + 1)

  if (status === 'completed') {
    // Step 1: the clue about the Big (skipped where a stop has none). Step 2: the next riddle.
    if (cp.clue && !showNext) {
      return (
        <Screen key="clue" title={cp.name}>
          <Mascot i={1}>Case progress: solved. Don't let it go to your head.</Mascot>
          <Note icon={Fingerprint} title="Clue recovered" i={2}>{cp.clue}</Note>
          <DelayedButton i={3} onClick={() => setShowNext(true)}>Next</DelayedButton>
        </Screen>
      )
    }
    return (
      <Screen key="next" title="Next lead">
        {/* The last checkpoint points at the final destination; the case file unveils its name. */}
        <Note icon={MapPin} title="Where to next" i={1}>“{next ? next.riddle : FINAL_DESTINATION.riddle}”</Note>
        <DelayedButton i={2} to="/hub">Back to case file</DelayedButton>
      </Screen>
    )
  }

  const challenge = CHALLENGES[id]
  return (
    <Screen key="active" title={cp.name}>
      <Mascot i={1}>{challenge?.intro ?? 'Tag verified. Your challenge for this stop is being prepared.'}</Mascot>
      {challenge && <Delayed i={2}><challenge.Game onSubmit={(answer) => complete(id, answer)} /></Delayed>}
      {/* Other checkpoints get their real mini-game in a later milestone. */}
      {!challenge && import.meta.env.DEV && <Button variant="ghost" onClick={() => complete(id, 'dev-skip')}>DEV: submit "dev-skip"</Button>}
    </Screen>
  )
}

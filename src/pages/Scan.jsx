import { useEffect, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { DelayedButton, Mascot, Screen } from '../components/ui.jsx'
import { useGame } from '../game/GameContext.jsx'

const ERRORS = {
  invalid_token: "That tag isn't in my case file. Are you sure it's one of ours?",
  wrong_checkpoint: "Nice try, detective. That stop comes later, so no skipping ahead.",
  network: "I couldn't reach the case file. Check your connection and tap the tag again.",
}

// Entry point for NFC/QR URLs: /scan/:token. The server validates the token; scanning is idempotent, so a StrictMode double-run is harmless.
export default function Scan() {
  const { token } = useParams()
  const { scan } = useGame()
  const [result, setResult] = useState(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per token
  useEffect(() => { scan(token).then(setResult) }, [token])

  if (!result) return null
  if (result.ok) return <Navigate to={`/checkpoint/${result.checkpointId}`} replace />
  return (
    <Screen title="Scan failed">
      <Mascot i={1}>{ERRORS[result.reason] ?? ERRORS.invalid_token}</Mascot>
      <DelayedButton i={2} to="/hub">Back to case file</DelayedButton>
    </Screen>
  )
}

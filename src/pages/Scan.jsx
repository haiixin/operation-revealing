import { useEffect, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { Button, Mascot, Screen } from '../components/ui.jsx'
import { useGame } from '../game/GameContext.jsx'

const ERRORS = {
  invalid_token: "Hmm, that tag doesn't match anything in my case file. Is it one of ours?",
  wrong_checkpoint: "Nice try, detective. That's a stop for later — you can't skip ahead.",
}

// Entry point for NFC/QR URLs: /scan/:token. Scanning is idempotent, so a StrictMode double-run is harmless.
export default function Scan() {
  const { token } = useParams()
  const { scan } = useGame()
  const [result, setResult] = useState(null)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per token
  useEffect(() => setResult(scan(token)), [token])

  if (!result) return null
  if (result.ok) return <Navigate to={`/checkpoint/${result.checkpointId}`} replace />
  return (
    <Screen title="Scan failed">
      <Mascot>{ERRORS[result.reason]}</Mascot>
      <Button to="/hub">Back to case file</Button>
    </Screen>
  )
}

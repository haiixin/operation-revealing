import { useEffect, useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { Check, Scan as ScanIcon } from '@phosphor-icons/react'
import { DelayedButton, Mascot, Screen } from '../components/ui.jsx'
import { useGame } from '../game/GameContext.jsx'

const SCAN_MS = 1600 // minimum time on the scanning animation, even if the server answers sooner
const TIMEOUT_MS = 15000 // stop waiting on the server after this long
const CHECK_MS = 1000 // how long the check mark shows before the checkpoint opens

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
  const [scanned, setScanned] = useState(false) // scanning animation has run long enough to read
  const [leave, setLeave] = useState(false) // check mark has been shown
  // eslint-disable-next-line react-hooks/exhaustive-deps -- run once per token
  useEffect(() => {
    // A rejected or hung request must end in the "network" error, not an endless scanning screen.
    const giveUp = new Promise((resolve) => setTimeout(resolve, TIMEOUT_MS, { ok: false, reason: 'network' }))
    Promise.race([scan(token).catch(() => ({ ok: false, reason: 'network' })), giveUp]).then(setResult)
  }, [token])
  useEffect(() => {
    const t = setTimeout(() => setScanned(true), SCAN_MS)
    return () => clearTimeout(t)
  }, [])
  const complete = result?.ok && scanned
  useEffect(() => {
    if (!complete) return
    const t = setTimeout(() => setLeave(true), CHECK_MS)
    return () => clearTimeout(t)
  }, [complete])

  if (leave) return <Navigate to={`/checkpoint/${result.checkpointId}`} replace />
  if (!result || result.ok) {
    return (
      <Screen className="items-center justify-center text-center">
        <div className="relative grid size-36 place-items-center overflow-hidden rounded-md border border-ink-700 bg-ink-900">
          {complete ? (
            <Check size={72} weight="bold" className="scan-check text-blood-text" aria-hidden="true" />
          ) : (
            <>
              <ScanIcon size={64} weight="duotone" className="text-fog" aria-hidden="true" />
              <span className="scan-line absolute inset-x-0 top-0 h-0.5 bg-blood-text" aria-hidden="true" />
            </>
          )}
        </div>
        <p role="status" className="font-mono text-sm uppercase tracking-widest text-fog">
          {complete ? 'Scan complete' : 'Scanning tag...'}
        </p>
      </Screen>
    )
  }
  return (
    <Screen title="Scan failed">
      <Mascot i={1}>{ERRORS[result.reason] ?? ERRORS.invalid_token}</Mascot>
      <DelayedButton i={2} to="/hub">Back to case file</DelayedButton>
    </Screen>
  )
}

import { useEffect, useRef, useState } from 'react'
import Challenge from './Challenge.jsx'
import { Button } from './ui.jsx'
import { SHAKE_TARGET } from '../config/checkpoints.js'
import { createShakeCounter } from '../game/shake.js'

const ANSWER = 'shake17' // Nothing secret here: the server holds only its hash, and the sensor can't be verified anyway.
const STALL_MS = 8000 // no shake detected this long after starting: offer the tap alternative

const MESSAGES = {
  rate_limited: 'Easy, detective. Too many tries at once. Give it a minute.',
  not_in_progress: 'Scan the tag at this stop first.',
}
const FALLBACK = 'Something went wrong. Try again in a moment.'

// iPhones ask permission (from a button press); other browsers just start sending motion events.
const initialStatus = () =>
  !('DeviceMotionEvent' in window) ? 'unsupported'
  : typeof DeviceMotionEvent.requestPermission === 'function' ? 'needs_permission'
  : 'listening'

// Checkpoint 3: shake the phone SHAKE_TARGET times. If motion is unavailable, denied, or not registering,
// a tap button counts instead. `onSubmit(answer)` asks the server to complete the checkpoint and resolves to
// { ok, reason? }; on success the parent screen changes, so only failures are shown here.
export default function ShakeChallenge({ onSubmit }) {
  const [status, setStatus] = useState(initialStatus) // unsupported | needs_permission | denied | listening
  const [count, setCount] = useState(0)
  const [stalled, setStalled] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const shook = useRef(false)
  const sent = useRef(false)

  async function enable() {
    try {
      setStatus((await DeviceMotionEvent.requestPermission()) === 'granted' ? 'listening' : 'denied')
    } catch {
      setStatus('denied')
    }
  }

  useEffect(() => {
    if (status !== 'listening') return
    const detect = createShakeCounter()
    const onMotion = (e) => {
      if (detect(e.accelerationIncludingGravity, Date.now())) {
        shook.current = true
        setCount((c) => Math.min(c + 1, SHAKE_TARGET))
      }
    }
    window.addEventListener('devicemotion', onMotion)
    const timer = setTimeout(() => !shook.current && setStalled(true), STALL_MS)
    return () => {
      window.removeEventListener('devicemotion', onMotion)
      clearTimeout(timer)
    }
  }, [status])

  async function finish() {
    if (sent.current) return
    sent.current = true
    setBusy(true)
    const result = await onSubmit(ANSWER)
    if (!result.ok) {
      setError(MESSAGES[result.reason] ?? FALLBACK)
      sent.current = false
      setBusy(false)
    }
  }
  useEffect(() => {
    if (count >= SHAKE_TARGET) finish()
  // eslint-disable-next-line react-hooks/exhaustive-deps -- fire when the target is reached
  }, [count])

  const showTap = status === 'unsupported' || status === 'denied' || stalled
  return (
    <Challenge title="Shake It Out" feedback={error}>
      <p className="leading-relaxed">Shake your phone {SHAKE_TARGET} times.</p>
      <p className="text-center font-mono text-6xl" role="status" aria-label={`${count} of ${SHAKE_TARGET} shakes`}>
        {count}<span className="text-fog"> / {SHAKE_TARGET}</span>
      </p>
      {status === 'needs_permission' && <Button onClick={enable}>Enable motion sensor</Button>}
      {status === 'denied' && <p className="leading-relaxed">Motion access was denied. Use the tap button instead.</p>}
      {status === 'unsupported' && <p className="leading-relaxed">This device can't sense motion. Use the tap button instead.</p>}
      {stalled && status === 'listening' && <p className="leading-relaxed">Not feeling any shakes? Tap instead.</p>}
      {showTap && (
        <Button variant="ghost" onClick={() => setCount((c) => Math.min(c + 1, SHAKE_TARGET))} disabled={busy}>
          Tap to count a shake
        </Button>
      )}
      {error && count >= SHAKE_TARGET && <Button onClick={finish} disabled={busy}>Try submitting again</Button>}
    </Challenge>
  )
}

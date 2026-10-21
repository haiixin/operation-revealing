import { useEffect, useState } from 'react'
import { Check } from '@phosphor-icons/react'
import Challenge from './Challenge.jsx'
import { Button } from './ui.jsx'
import { captchaSrc } from '../config/checkpoints.js'
import { useGame } from '../game/GameContext.jsx'

const MESSAGES = {
  wrong_answer: "Wrong humans. Here's a fresh set. Try not to misidentify yourself this time.",
  rate_limited: 'Easy, detective. Too many tries at once. Give it a minute.',
  not_in_progress: 'Scan the tag at this stop first.',
  no_puzzle: 'The photo set is not ready yet. Ask the Big to check the case file.',
}
const FALLBACK = 'Something went wrong. Try again in a moment.'

// Checkpoint 2: pick every photo of yourself in a 3×3 grid. The server chooses the photos and checks the answer;
// on success the parent screen changes (via useGame), so only failures are shown here.
export default function Captcha() {
  const { state, captchaPuzzle, submitCaptcha } = useGame()
  const [images, setImages] = useState(null)
  const [selected, setSelected] = useState(new Set())
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  // The server stores each puzzle it deals, so only the latest one can be answered.
  async function load(isStale = () => false) {
    const r = await captchaPuzzle()
    if (isStale()) return
    setSelected(new Set())
    if (r.ok) setImages(r.images)
    else setError(MESSAGES[r.reason] ?? FALLBACK)
  }
  // `cancelled` stops React StrictMode's first mount from overwriting the puzzle the second mount displays.
  useEffect(() => {
    let cancelled = false
    load(() => cancelled)
    return () => { cancelled = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount
  }, [])

  function toggle(id) {
    setError('')
    setSelected((s) => {
      const next = new Set(s)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }

  async function submit() {
    setBusy(true)
    const r = await submitCaptcha([...selected])
    if (!r.ok) {
      setError(MESSAGES[r.reason] ?? FALLBACK)
      // The server discards a failed puzzle, so deal a new one (not needed if we're rate limited or errored).
      if (r.reason === 'wrong_answer') await load()
      setBusy(false)
    }
  }

  return (
    <Challenge title="Are You Human?" feedback={error}>
      {/* reCAPTCHA-style prompt banner above the grid */}
      <div className="rounded-md bg-ink-700 px-5 py-5 text-white">
        <p>Select all squares with</p>
        <p className="text-3xl font-bold leading-tight">{state.name ?? 'you'}</p>
      </div>
      {images && (
        // Like the standard captcha: tight grid, a picked photo shrinks and gets a check in its corner.
        <ul className="grid grid-cols-3 gap-1">
          {images.map((id) => {
            const on = selected.has(id)
            return (
              <li key={id}>
                <button
                  type="button"
                  aria-pressed={on}
                  aria-label={`Photo ${images.indexOf(id) + 1}`}
                  onClick={() => toggle(id)}
                  className="relative block aspect-square w-full overflow-hidden bg-ink-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone"
                >
                  <img
                    src={captchaSrc(id)}
                    alt=""
                    className={`h-full w-full object-cover transition-transform ${on ? 'scale-75' : ''}`}
                    draggable="false"
                  />
                  {on && (
                    <span className="absolute left-1 top-1 grid size-6 place-items-center rounded-full bg-blood text-white">
                      <Check size={16} weight="bold" aria-hidden="true" />
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <Button onClick={submit} disabled={busy || !images || selected.size === 0}>Submit evidence</Button>
    </Challenge>
  )
}

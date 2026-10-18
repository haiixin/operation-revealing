import { useState } from 'react'
import Challenge from './Challenge.jsx'
import { Button } from './ui.jsx'
import { DECODER } from '../config/checkpoints.js'
import { glyphFor } from '../game/decoder.js'

const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']

const MESSAGES = {
  wrong_answer: "That's not it. Check the key and try again. I believe in you. Mostly.",
  rate_limited: "Easy, detective. Too many guesses at once. Give it a minute.",
  not_in_progress: 'Scan the tag at this stop first.',
}
const FALLBACK = 'Something went wrong. Try again in a moment.'

// Checkpoint 1: decode a message written in a fictional alphabet. `onSubmit(answer)` asks the server to check it
// and resolves to { ok, reason? }; on success the parent screen changes, so only failures are shown here.
export default function DecoderDetective({ onSubmit }) {
  const [guess, setGuess] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    const result = await onSubmit(guess)
    if (!result.ok) {
      setError(MESSAGES[result.reason] ?? FALLBACK)
      setBusy(false)
    }
  }

  return (
    <Challenge title="Decoding Detective" feedback={error}>
      <p className="break-words font-mono text-3xl leading-snug tracking-widest" aria-label="Encoded message">
        {DECODER.encoded}
      </p>

      <div>
        <p className="mb-2 text-sm text-fog">Key</p>
        <ul className="grid grid-cols-5 gap-2 font-mono">
          {LETTERS.map((l) => (
            <li key={l} className="flex items-center justify-between rounded-md border border-ink-700 bg-ink-800 px-2 py-2">
              <span className="text-xl">{glyphFor(l, DECODER.glyphs)}</span>
              <span className="text-fog">{l}</span>
            </li>
          ))}
        </ul>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-2">
        <label htmlFor="decoded" className="font-semibold">Decoded message</label>
        <input
          id="decoded"
          required
          value={guess}
          onChange={(e) => {
            setGuess(e.target.value)
            setError('')
          }}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck="false"
          className="min-h-14 rounded-md border border-ink-700 bg-ink-950 px-4 uppercase text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone"
        />
        <Button type="submit" className="mt-2" disabled={busy}>Submit answer</Button>
      </form>
    </Challenge>
  )
}

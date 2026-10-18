import { useState } from 'react'
import Challenge from './Challenge.jsx'
import { Button } from './ui.jsx'
import { DECODER } from '../config/checkpoints.js'
import { encode, glyphFor, isCorrect } from '../game/decoder.js'

const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ']

// Checkpoint 1: decode a message written in a fictional alphabet. Calls onSolve() on a correct answer.
export default function DecoderDetective({ onSolve }) {
  const [guess, setGuess] = useState('')
  const [wrong, setWrong] = useState(false)

  function submit(e) {
    e.preventDefault()
    if (isCorrect(guess, DECODER.answer)) onSolve()
    else setWrong(true)
  }

  return (
    <Challenge title="Decoding Detective" feedback={wrong && "That's not it. Check the key and try again. I believe in you. Mostly."}>
      <p className="break-words font-mono text-3xl leading-snug tracking-widest" aria-label="Encoded message">
        {encode(DECODER.answer, DECODER.glyphs)}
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
            setWrong(false)
          }}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck="false"
          className="min-h-14 rounded-md border border-ink-700 bg-ink-950 px-4 uppercase text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone"
        />
        <Button type="submit" className="mt-2">Submit answer</Button>
      </form>
    </Challenge>
  )
}

import { useState } from 'react'
import { ArrowDown, ArrowUp, X } from '@phosphor-icons/react'
import Challenge from './Challenge.jsx'
import { Button } from './ui.jsx'
import { useGame } from '../game/GameContext.jsx'

const MAX_GUESSES = 20 // same limits as submit_guesses in the database
const MAX_LENGTH = 60

const MESSAGES = {
  not_in_progress: 'Scan the tag at this stop first.',
  no_guesses: 'Place at least one bet, detective.',
  too_many: `That's a lot of suspects. Keep it to ${MAX_GUESSES}.`,
  invalid: `Keep each name under ${MAX_LENGTH} characters.`,
}
const FALLBACK = 'Something went wrong. Try again in a moment.'

const iconButton =
  'grid size-12 place-items-center rounded-md border border-ink-700 text-bone active:bg-ink-800 disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone'

// Checkpoint 4: build a ranked list of who the Big might be. The server saves it and completes the checkpoint
// together (submit_guesses); on success the parent screen changes, so only failures are shown here.
export default function GuessList() {
  const { submitGuesses } = useGame()
  const [names, setNames] = useState([])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  function add(e) {
    e.preventDefault()
    const name = draft.trim()
    if (!name) return
    if (names.some((n) => n.toLowerCase() === name.toLowerCase())) return setError(`${name} is already on your list.`)
    if (names.length >= MAX_GUESSES) return setError(MESSAGES.too_many)
    setNames([...names, name])
    setDraft('')
    setError('')
  }

  function move(from, to) {
    const next = [...names]
    next.splice(to, 0, next.splice(from, 1)[0])
    setNames(next)
  }

  async function submit() {
    setBusy(true)
    const r = await submitGuesses(names)
    if (!r.ok) {
      setError(MESSAGES[r.reason] ?? FALLBACK)
      setBusy(false)
    }
  }

  return (
    <Challenge title="Place Your Bets" feedback={error}>
      <p className="leading-relaxed">Who do you think your Big is? Add names and rank them, best guess first.</p>

      <form onSubmit={add} className="flex gap-2">
        <label htmlFor="guess" className="sr-only">Name</label>
        <input
          id="guess"
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value)
            setError('')
          }}
          maxLength={MAX_LENGTH}
          autoComplete="off"
          placeholder="Add a name"
          className="min-h-14 min-w-0 flex-1 rounded-md border border-ink-700 bg-ink-950 px-4 text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone"
        />
        <Button type="submit" className="!w-auto" disabled={!draft.trim()}>Add</Button>
      </form>

      {names.length > 0 && (
        <ol className="flex flex-col gap-2">
          {names.map((name, i) => (
            <li key={name} className="flex items-center gap-2 rounded-md border border-ink-700 bg-ink-800 p-2">
              <span className="w-8 text-center font-mono text-xl text-fog">{i + 1}</span>
              <span className="min-w-0 flex-1 break-words">{name}</span>
              <button type="button" className={iconButton} aria-label={`Move ${name} up`} disabled={i === 0} onClick={() => move(i, i - 1)}>
                <ArrowUp size={20} aria-hidden="true" />
              </button>
              <button type="button" className={iconButton} aria-label={`Move ${name} down`} disabled={i === names.length - 1} onClick={() => move(i, i + 1)}>
                <ArrowDown size={20} aria-hidden="true" />
              </button>
              <button type="button" className={iconButton} aria-label={`Remove ${name}`} onClick={() => setNames(names.filter((_, j) => j !== i))}>
                <X size={20} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>
      )}

      <Button onClick={submit} disabled={busy || names.length === 0}>Lock in my bets</Button>
    </Challenge>
  )
}

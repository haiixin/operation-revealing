import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button, Delayed, DelayedButton, Mascot, Screen } from '../components/ui.jsx'
import { useGame } from '../game/GameContext.jsx'
import { useAuth } from '../auth/PlayerAuth.jsx'

const INPUT = 'min-h-14 rounded-md border border-ink-700 bg-ink-900 px-4 text-bone placeholder:text-fog focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone'

function Title() {
  return (
    <h1 className="rise pt-10 text-5xl font-bold leading-[1.05] tracking-tight">
      Operation:
      <br />
      <span className="text-blood-text">Revealing</span>
    </h1>
  )
}

export default function Welcome() {
  const { state, loading: gameLoading, refresh } = useGame()
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [askName, setAskName] = useState(false) // intro first, then the sign-in form
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { loading: authLoading, configured, redeem } = useAuth()
  const navigate = useNavigate()
  const from = useLocation().state?.from // where an unauthenticated visitor was headed, e.g. a scanned tag

  // The access code is checked by the server; the browser only ever holds the resulting session.
  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      let current = state
      if (!current) {
        await redeem(code, name.trim())
        current = await refresh()
        if (!current) throw new Error('Something went wrong. Try again in a moment.')
      }
      navigate(from ?? (current.gameStatus === 'not_started' ? '/briefing' : '/hub'))
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  if (authLoading || gameLoading) return null

  if (state && state.gameStatus !== 'not_started') {
    return (
      <Screen key="returning">
        <Title />
        <Mascot i={1}>Welcome back{state.name ? `, ${state.name}` : ''}. The case file is right where you left it.</Mascot>
        <Delayed i={2}>
          <div className="flex flex-col gap-3">
            <Button to="/hub">Continue investigation</Button>
          </div>
        </Delayed>
      </Screen>
    )
  }

  return (
    <Screen key="new">
      <Title />
      <Mascot i={1}>Somebody on campus is your Big. I've seen the file and I'm saying nothing. Shall we begin?</Mascot>
      {!askName && <DelayedButton i={2} onClick={() => setAskName(true)}>Next</DelayedButton>}
      {askName && (
        <form className="rise flex flex-col gap-2" onSubmit={submit}>
          {!state && (
            <>
              <label htmlFor="name" className="font-semibold">Your name, detective</label>
              <input id="name" required value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" maxLength={60} className={INPUT} />
            </>
          )}
          {!state && (
            <>
              <label htmlFor="code" className="mt-2 font-semibold">Access code</label>
              <input id="code" required value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck="false" className={INPUT} />
            </>
          )}
          <Button type="submit" className="mt-3" disabled={busy || !configured}>Open the case</Button>
          <p role="status" className="min-h-6 text-blood-text">{!configured ? 'The case file server is not configured.' : error}</p>
        </form>
      )}
    </Screen>
  )
}

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Delayed, DelayedButton, Mascot, Screen } from '../components/ui.jsx'
import { useGame } from '../game/GameContext.jsx'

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
  const { state, startSession, resetSession } = useGame()
  const [name, setName] = useState('')
  const [askName, setAskName] = useState(false) // intro first, then the name form
  const navigate = useNavigate()

  if (state) {
    return (
      <Screen key="returning">
        <Title />
        <Mascot i={1}>Welcome back{state.name ? `, ${state.name}` : ''}. The case file is right where you left it.</Mascot>
        <Delayed i={2}>
          <div className="flex flex-col gap-3">
            <Button to="/hub">Continue investigation</Button>
            <Button variant="ghost" onClick={resetSession}>Start over</Button>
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
        <form
          className="rise flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            startSession(name.trim())
            navigate('/briefing')
          }}
        >
          <label htmlFor="name" className="font-semibold">Your name, detective</label>
          <input
            id="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="given-name"
            className="min-h-14 rounded-md border border-ink-700 bg-ink-900 px-4 text-bone placeholder:text-fog focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone"
          />
          <Button type="submit" className="mt-3">Open the case</Button>
        </form>
      )}
    </Screen>
  )
}

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Mascot, Screen } from '../components/ui.jsx'
import { useGame } from '../game/GameContext.jsx'

export default function Welcome() {
  const { state, startSession, resetSession } = useGame()
  const [name, setName] = useState('')
  const navigate = useNavigate()

  if (state) {
    return (
      <Screen title="Operation: Revealing">
        <Mascot>Welcome back{state.name ? `, ${state.name}` : ''}. The case file is right where you left it.</Mascot>
        <Button to="/hub">Continue investigation</Button>
        <Button variant="ghost" onClick={resetSession}>Start over</Button>
      </Screen>
    )
  }

  return (
    <Screen title="Operation: Revealing">
      <Mascot>A mystery has landed on your desk. Somebody out there is your Big. Shall we find out who?</Mascot>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          startSession(name.trim())
          navigate('/briefing')
        }}
      >
        <label htmlFor="name" className="font-semibold">Detective name</label>
        <input
          id="name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="given-name"
          className="min-h-12 rounded-xl bg-paper px-4 text-ink"
        />
        <Button type="submit">Open the case</Button>
      </form>
    </Screen>
  )
}

import { useState } from 'react'
import { Button, Screen } from '../components/ui.jsx'
import { adminSupabase } from '../lib/supabase.js'

// Admin sign-in by email magic link. Only existing auth users can sign in (shouldCreateUser: false),
// and they still need a row in the admins table to get past AdminGate.
export default function AdminLogin() {
  const [email, setEmail] = useState('')
  const [phase, setPhase] = useState('idle') // idle | sending | sent | error

  async function submit(e) {
    e.preventDefault()
    if (!adminSupabase) return setPhase('error')
    setPhase('sending')
    const { error } = await adminSupabase.auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: false, emailRedirectTo: `${window.location.origin}/admin` },
    })
    setPhase(error ? 'error' : 'sent')
  }

  return (
    <Screen title="Admin sign-in">
      <form onSubmit={submit} className="flex flex-col gap-2">
        <label htmlFor="admin-email" className="font-semibold">Email</label>
        <input
          id="admin-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="min-h-14 rounded-md border border-ink-700 bg-ink-900 px-4 text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone"
        />
        <Button type="submit" className="mt-3" disabled={phase === 'sending'}>Email me a sign-in link</Button>
      </form>
      <p role="status" className="min-h-6 leading-relaxed">
        {phase === 'sent' && 'Check your email for the sign-in link.'}
        {phase === 'error' && 'Could not send the link. Check the address and try again.'}
      </p>
    </Screen>
  )
}

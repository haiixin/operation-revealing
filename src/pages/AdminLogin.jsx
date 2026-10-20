import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Screen } from '../components/ui.jsx'
import { adminSupabase } from '../lib/supabase.js'

// Admin sign-in by email and password (no email is sent, so no mailer rate limit). The user must already exist
// in Supabase Auth, and still needs a row in the admins table to get past AdminGate.
export default function AdminLogin() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [phase, setPhase] = useState('idle') // idle | sending | error
  const [detail, setDetail] = useState('') // Supabase's own reason; this page is admin-only, so it is safe to show

  async function submit(e) {
    e.preventDefault()
    if (!adminSupabase) return setPhase('error')
    setPhase('sending')
    const { error } = await adminSupabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) {
      setDetail(error.message)
      return setPhase('error')
    }
    navigate('/admin', { replace: true })
  }

  const input = 'min-h-14 rounded-md border border-ink-700 bg-ink-900 px-4 text-bone focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bone'
  return (
    <Screen title="Admin sign-in">
      <form onSubmit={submit} className="flex flex-col gap-2">
        <label htmlFor="admin-email" className="font-semibold">Email</label>
        <input id="admin-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} />
        <label htmlFor="admin-password" className="mt-2 font-semibold">Password</label>
        <input id="admin-password" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
        <Button type="submit" className="mt-3" disabled={phase === 'sending'}>Sign in</Button>
      </form>
      <p role="status" className="min-h-6 leading-relaxed">
        {phase === 'error' && 'Could not sign in. Check the email and password and try again.'}
        {phase === 'error' && detail && <span className="block font-mono text-sm text-fog">{detail}</span>}
      </p>
    </Screen>
  )
}

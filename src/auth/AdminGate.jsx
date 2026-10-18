import { useEffect, useState } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { adminSupabase } from '../lib/supabase.js'
import { Button, Screen } from '../components/ui.jsx'

// Layout route for /admin: requires a session on the separate admin client AND membership of the admins allowlist.
// The check is is_admin() in the database, the same function the RLS policies use, so the UI cannot disagree with them.
export default function AdminGate() {
  const [status, setStatus] = useState('loading') // loading | signed_out | denied | ok

  useEffect(() => {
    if (!adminSupabase) return setStatus('signed_out')
    async function check(session) {
      if (!session) return setStatus('signed_out')
      const { data } = await adminSupabase.rpc('is_admin')
      setStatus(data === true ? 'ok' : 'denied')
    }
    adminSupabase.auth.getSession().then(({ data }) => check(data.session))
    const { data } = adminSupabase.auth.onAuthStateChange((_e, s) => {
      if (!s) setStatus('signed_out')
    })
    return () => data.subscription.unsubscribe()
  }, [])

  if (status === 'loading') return null
  if (status === 'signed_out') return <Navigate to="/admin/login" replace />
  if (status === 'denied') {
    return (
      <Screen title="Not authorized">
        <p className="leading-relaxed">This account is not on the admin list.</p>
        <Button variant="ghost" onClick={() => adminSupabase.auth.signOut()}>Sign out</Button>
      </Screen>
    )
  }
  return <Outlet />
}

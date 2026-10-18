import { Button, Screen } from '../components/ui.jsx'
import { adminSupabase } from '../lib/supabase.js'

// Placeholder behind AdminGate. The real dashboard is Milestone 5.
export default function AdminHome() {
  return (
    <Screen title="Admin">
      <p className="leading-relaxed text-fog">Signed in. The dashboard arrives in Milestone 5.</p>
      <Button variant="ghost" onClick={() => adminSupabase.auth.signOut()}>Sign out</Button>
    </Screen>
  )
}

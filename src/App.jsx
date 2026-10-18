import { Navigate, Route, Routes } from 'react-router-dom'
import { useGame } from './game/GameContext.jsx'
import Welcome from './pages/Welcome.jsx'
import Briefing from './pages/Briefing.jsx'
import Hub from './pages/Hub.jsx'
import Scan from './pages/Scan.jsx'
import Checkpoint from './pages/Checkpoint.jsx'
import Final from './pages/Final.jsx'
import AdminGate from './auth/AdminGate.jsx'
import AdminLogin from './pages/AdminLogin.jsx'
import AdminHome from './pages/AdminHome.jsx'
import { useAuth } from './auth/PlayerAuth.jsx'

// Pages other than the welcome flow need a real Supabase session (restored on load) plus the local game state.
function Protected({ children }) {
  const { session, loading } = useAuth()
  const { state } = useGame()
  if (loading) return null
  return session && state ? children : <Navigate to="/" replace />
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Welcome />} />
      <Route path="/briefing" element={<Protected><Briefing /></Protected>} />
      <Route path="/hub" element={<Protected><Hub /></Protected>} />
      <Route path="/scan/:token" element={<Protected><Scan /></Protected>} />
      <Route path="/checkpoint/:id" element={<Protected><Checkpoint /></Protected>} />
      <Route path="/final" element={<Protected><Final /></Protected>} />
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/admin" element={<AdminGate />}>
        <Route index element={<AdminHome />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

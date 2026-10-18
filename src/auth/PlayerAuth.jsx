import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'

const AuthContext = createContext(null)

const GENERIC_ERROR = 'Something went wrong. Try again in a moment.'

// Restores the player's Supabase session on load and keeps it in sync (refresh, sign-out in another tab).
export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(Boolean(supabase))

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const api = {
    session,
    loading,
    configured: Boolean(supabase),
    // The edge function checks the access code server-side and returns a one-time token; verifyOtp turns it
    // into a real session. Throws an Error with a player-friendly message.
    async redeem(code, name) {
      if (!supabase) throw new Error('The case file server is not configured.')
      const { data, error } = await supabase.functions.invoke('redeem-code', { body: { code, name } })
      if (error) {
        throw new Error(error.context?.status === 401 ? "That access code isn't in my files." : GENERIC_ERROR)
      }
      const { error: otpError } = await supabase.auth.verifyOtp({ token_hash: data.token_hash, type: 'magiclink' })
      if (otpError) throw new Error(GENERIC_ERROR)
    },
    signOut: () => supabase?.auth.signOut(),
  }
  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>
}

export const useAuth = () => useContext(AuthContext)

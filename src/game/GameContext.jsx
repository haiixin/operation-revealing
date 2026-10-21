import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import { useAuth } from '../auth/PlayerAuth.jsx'

const GameContext = createContext(null)

// The database is the authority for progress. This provider only mirrors it: it loads the player's state with
// my_progress() and sends scans and answers to server functions that validate them (see the progression migration).
// State shape: { name, gameStatus, startedAt, checkpoints: { [order]: { status, arrivedAt, completedAt } } }.
export function GameProvider({ children }) {
  const { session } = useAuth()
  const userId = session?.user.id ?? null
  const [state, setState] = useState(null)
  const [loadedFor, setLoadedFor] = useState(null) // which user `state` was fetched for

  // Returns the fresh state (or null) so callers can route on it right after a sign-in. Reads the user from the
  // client rather than React state, which may not have caught up with a sign-in that just finished.
  const refresh = useCallback(async () => {
    const { data: auth } = await supabase.auth.getSession()
    const { data } = await supabase.rpc('my_progress')
    setState(data ?? null)
    setLoadedFor(auth.session?.user.id ?? null)
    return data ?? null
  }, [])

  useEffect(() => {
    if (!supabase) return
    if (!userId) {
      setState(null)
      setLoadedFor(null)
    } else if (loadedFor !== userId) {
      refresh()
    }
  }, [userId, loadedFor, refresh])

  // Rejected calls return { ok: false, reason } just like server-side rejections, so the UI handles both alike.
  async function call(fn, args) {
    const { data, error } = await supabase.rpc(fn, args)
    if (error || !data) return { ok: false, reason: 'network' }
    await refresh()
    return data
  }

  const api = {
    state,
    loading: Boolean(userId) && loadedFor !== userId,
    refresh,
    setName: (name) => call('set_my_name', { p_name: name }),
    scan: (token) => call('scan_checkpoint', { p_token: token }),
    complete: (order, answer) => call('complete_checkpoint', { p_order: order, p_answer: answer }),
    // Deals a new CAPTCHA puzzle: { ok, images } or { ok: false, reason }. Needs no progress refresh.
    captchaPuzzle: async () => {
      const { data, error } = await supabase.rpc('captcha_puzzle')
      return error || !data ? { ok: false, reason: 'network' } : data
    },
    submitCaptcha: (selected) => call('submit_captcha', { p_selected: selected }),
    // Saves the ranked guesses and completes checkpoint 4 together.
    submitGuesses: (names) => call('submit_guesses', { p_names: names }),
  }
  return <GameContext.Provider value={api}>{children}</GameContext.Provider>
}

export const useGame = () => useContext(GameContext)

import { createContext, useContext, useEffect, useState } from 'react'
import { initialState, scan as scanFn, complete as completeFn } from './progress.js'

const KEY = 'operation-revealing:mock-session'
const GameContext = createContext(null)

// Mock session in localStorage (Phase 1 only). Phase 3 replaces this with Supabase.
function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null }
}

export function GameProvider({ children }) {
  const [state, setState] = useState(load) // null = no session yet

  useEffect(() => {
    try {
      if (state) localStorage.setItem(KEY, JSON.stringify(state))
      else localStorage.removeItem(KEY)
    } catch { /* private mode: progress just won't survive refresh */ }
  }, [state])

  const api = {
    state,
    startSession: (name) => setState(initialState(name)),
    resetSession: () => setState(null),
    // Computes from current state so the caller gets the result synchronously.
    scan(token) {
      const { state: next, result } = scanFn(state, token)
      if (next !== state) setState(next)
      return result
    },
    complete: (id) => setState((s) => completeFn(s, id)),
  }
  return <GameContext.Provider value={api}>{children}</GameContext.Provider>
}

export const useGame = () => useContext(GameContext)

// Pure checkpoint state machine: locked → available → in_progress → completed.
// No React, no storage, so the same rules can move server-side in Phase 3.
import { CHECKPOINTS } from '../config/checkpoints.js'

export function initialState(name = '') {
  return {
    name,
    gameStatus: 'not_started', // not_started | active | ready_for_reveal | finished
    startedAt: null,
    checkpoints: Object.fromEntries(
      CHECKPOINTS.map((c) => [c.id, { status: c.id === 1 ? 'available' : 'locked', arrivedAt: null, completedAt: null }]),
    ),
  }
}

// Returns { state, result } where result is { ok, reason?, checkpointId? }.
// Idempotent: re-scanning an in_progress or completed checkpoint changes nothing.
export function scan(state, token, now = Date.now()) {
  const cp = CHECKPOINTS.find((c) => c.demoToken === token)
  if (!cp) return { state, result: { ok: false, reason: 'invalid_token' } }
  const cur = state.checkpoints[cp.id]
  if (cur.status === 'locked') return { state, result: { ok: false, reason: 'wrong_checkpoint', checkpointId: cp.id } }
  if (cur.status !== 'available') return { state, result: { ok: true, checkpointId: cp.id } }
  return {
    state: {
      ...state,
      gameStatus: 'active',
      startedAt: state.startedAt ?? now, // stopwatch starts at first activation
      checkpoints: { ...state.checkpoints, [cp.id]: { ...cur, status: 'in_progress', arrivedAt: now } },
    },
    result: { ok: true, checkpointId: cp.id },
  }
}

// Only an in_progress checkpoint can complete; completing unlocks the next one.
export function complete(state, id, now = Date.now()) {
  const cur = state.checkpoints[id]
  if (cur?.status !== 'in_progress') return state
  const next = state.checkpoints[id + 1]
  return {
    ...state,
    gameStatus: next ? state.gameStatus : 'ready_for_reveal',
    checkpoints: {
      ...state.checkpoints,
      [id]: { ...cur, status: 'completed', completedAt: now },
      ...(next && { [id + 1]: { ...next, status: 'available' } }),
    },
  }
}

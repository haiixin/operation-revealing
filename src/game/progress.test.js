import test from 'node:test'
import assert from 'node:assert/strict'
import { initialState, scan, complete } from './progress.js'

test('cannot scan a locked checkpoint', () => {
  const r = scan(initialState(), 'rec-center-demo')
  assert.equal(r.result.reason, 'wrong_checkpoint')
  assert.equal(r.state.checkpoints[2].status, 'locked')
})

test('invalid token rejected', () => {
  assert.equal(scan(initialState(), 'nope').result.reason, 'invalid_token')
})

test('scan is idempotent and starts the clock once', () => {
  const a = scan(initialState(), 'baker-einstein-demo', 100).state
  const b = scan(a, 'baker-einstein-demo', 999).state
  assert.deepEqual(a, b)
  assert.equal(b.startedAt, 100)
})

test('cannot complete before scanning; completing unlocks next', () => {
  const s0 = initialState()
  assert.equal(complete(s0, 1), s0)
  const s2 = complete(scan(s0, 'baker-einstein-demo').state, 1)
  assert.equal(s2.checkpoints[1].status, 'completed')
  assert.equal(s2.checkpoints[2].status, 'available')
})

test('finishing checkpoint 4 makes game ready_for_reveal', () => {
  let s = initialState()
  const tokens = ['baker-einstein-demo', 'rec-center-demo', 'uu-mustang-demo', 'cal-poly-sign-demo']
  tokens.forEach((t, i) => { s = complete(scan(s, t).state, i + 1) })
  assert.equal(s.gameStatus, 'ready_for_reveal')
})

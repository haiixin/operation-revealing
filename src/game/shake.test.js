import test from 'node:test'
import assert from 'node:assert/strict'
import { createShakeCounter } from './shake.js'

const rest = { x: 0, y: 0, z: 9.81 }
const hard = { x: 20, y: 10, z: 12 } // magnitude ~25, well above resting gravity

test('a phone at rest or moved gently is not a shake', () => {
  const detect = createShakeCounter()
  assert.equal(detect(rest, 0), false)
  assert.equal(detect({ x: 2, y: 1, z: 11 }, 1000), false)
})

test('a hard reading counts once; follow-ups inside the cooldown are the same shake', () => {
  const detect = createShakeCounter()
  assert.equal(detect(hard, 1000), true)
  assert.equal(detect(hard, 1100), false)
  assert.equal(detect(hard, 1399), false)
  assert.equal(detect(hard, 1400), true) // cooldown over
})

test('missing sensor values are ignored', () => {
  const detect = createShakeCounter()
  assert.equal(detect({ x: null, y: null, z: null }, 0), false)
  assert.equal(detect(undefined, 0), false)
  assert.equal(detect(hard, 10), true) // and a bad reading does not start the cooldown
})

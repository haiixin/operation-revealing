import test from 'node:test'
import assert from 'node:assert/strict'
import { encode, isCorrect } from './decoder.js'

const glyphs = 'ZYXWVUTSRQPONMLKJIHGFEDCBA' // reversed alphabet: A→Z, B→Y …

test('encode substitutes letters and keeps spaces', () => {
  assert.equal(encode('abc d', glyphs), 'ZYX W')
})

test('answer ignores case, spacing and punctuation', () => {
  assert.ok(isCorrect(' the  trail, begins here! ', 'THE TRAIL BEGINS HERE'))
})

test('wrong or empty answers are rejected', () => {
  assert.equal(isCorrect('the trail ends here', 'THE TRAIL BEGINS HERE'), false)
  assert.equal(isCorrect('   ', ''), false)
})

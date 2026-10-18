import test from 'node:test'
import assert from 'node:assert/strict'
import { encode, normalizeAnswer } from './decoder.js'

const glyphs = 'ZYXWVUTSRQPONMLKJIHGFEDCBA' // reversed alphabet: A→Z, B→Y …

test('encode substitutes letters and keeps spaces', () => {
  assert.equal(encode('abc d', glyphs), 'ZYX W')
})

test('answers are compared without case, spacing or punctuation', () => {
  assert.equal(normalizeAnswer(' The  Trail, begins here! '), 'thetrailbeginshere')
})

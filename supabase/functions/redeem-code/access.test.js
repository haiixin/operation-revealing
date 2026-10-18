import test from 'node:test'
import assert from 'node:assert/strict'
import { cleanName, codeMatches, describeCode, describeSecret, hashCode } from './access.js'

test('hashCode is stable and ignores case and surrounding spaces', async () => {
  const h = await hashCode('Open Sesame')
  assert.equal(h, await hashCode('  open sesame '))
  assert.equal(h, await hashCode('open sesame\r\n')) // a pasted trailing newline must not change the result
  assert.match(h, /^[0-9a-f]{64}$/)
})

test('correct code matches its hash', async () => {
  assert.equal(await codeMatches('OPEN sesame', await hashCode('open sesame')), true)
})

test('wrong, empty or missing codes never match', async () => {
  const expected = await hashCode('open sesame')
  assert.equal(await codeMatches('open sesam', expected), false)
  assert.equal(await codeMatches('', expected), false)
  assert.equal(await codeMatches(undefined, expected), false)
  assert.equal(await codeMatches('open sesame', ''), false) // secret not configured: fail closed
  assert.equal(await codeMatches('open sesame', undefined), false)
  assert.equal(await codeMatches('open sesame', expected.slice(0, 10)), false) // malformed hash
})

test('cleanName trims and rejects blank or oversized names', () => {
  assert.equal(cleanName('  Ada '), 'Ada')
  assert.equal(cleanName('   '), null)
  assert.equal(cleanName(null), null)
  assert.equal(cleanName('x'.repeat(61)), null)
})

test('diagnostics describe shape without leaking the code or hash', async () => {
  const hash = await hashCode('Sup3r-Secret-Code')
  const badSecret = `"${hash}"\n` // the kind of mistake a shell can make: quotes and a newline
  const log = JSON.stringify({ secret: describeSecret(badSecret), submitted: describeCode(' Sup3r-Secret-Code\n') })
  assert.ok(!log.includes('Sup3r') && !log.includes(hash.slice(0, 8)))
  assert.deepEqual(describeSecret(badSecret), { set: true, length: 67, isHex64: false, hasEdgeWhitespace: true, hasQuotes: true })
  assert.equal(describeSecret(hash).isHex64, true)
  assert.equal(describeSecret(undefined).set, false)
  assert.deepEqual(describeCode(' Ab c\n'), {
    length: 6, trimmedLength: 4, hasEdgeWhitespace: true, hasInnerWhitespace: true, hasUppercase: true, hasNonAscii: false,
  })
})

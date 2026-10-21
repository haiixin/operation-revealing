// set_my_name: first name sticks, validation, isolation, and a new player starts without a name.
import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { createDb } from './helpers.js'

const [A, B, NOBODY] = ['a0000000-0000-0000-0000-00000000000a', 'b0000000-0000-0000-0000-00000000000b', 'c0000000-0000-0000-0000-00000000000c']
let db, as, rows
const call = (uid, sql, ...args) => as('authenticated', uid, async () => (await db.query(`select ${sql} as r`, args)).rows[0].r)
const nameOf = async (uid) => (await rows('select name from public.players where auth_user_id = $1', [uid]))[0].name

before(async () => {
  ;({ db, as, rows } = await createDb())
  await db.exec(`
    insert into auth.users (id, email) values ('${A}', 'a@x'), ('${B}', 'b@x'), ('${NOBODY}', 'n@x');
    insert into public.players (auth_user_id) values ('${A}'), ('${B}'); -- no name, as redeem-code now creates them
  `)
})

test('a new player has no name and my_progress reports it as null', async () => {
  assert.equal(await nameOf(A), null)
  assert.equal((await call(A, 'public.my_progress()')).name, null)
})

test('blank, whitespace-only and overlong names are rejected', async () => {
  for (const bad of ['', '   ', '\t\n', null, 'x'.repeat(61)]) assert.equal((await call(A, 'public.set_my_name($1)', bad)).reason, 'invalid_name')
  assert.equal(await nameOf(A), null)
})

test('the first valid name is trimmed and kept; later calls cannot change it', async () => {
  assert.equal((await call(A, 'public.set_my_name($1)', '  Ada ')).ok, true)
  assert.equal(await nameOf(A), 'Ada')
  assert.equal((await call(A, 'public.set_my_name($1)', 'Mallory')).ok, true)
  assert.equal(await nameOf(A), 'Ada')
  assert.equal(await nameOf(B), null) // other players are untouched
})

test('a caller with no player row is refused', async () => {
  assert.equal((await call(NOBODY, 'public.set_my_name($1)', 'Eve')).reason, 'not_signed_in')
})

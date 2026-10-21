// access_codes holds code hashes: browser roles must not touch it, and malformed hashes are rejected.
import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { createDb } from './helpers.js'
import { hashCode } from '../functions/redeem-code/access.js'

const [A, ADMIN] = ['a0000000-0000-0000-0000-00000000000a', 'ad000000-0000-0000-0000-0000000000ad']
let db, as, denied

before(async () => {
  ;({ db, as, denied } = await createDb())
  await db.exec(`insert into auth.users (id, email) values ('${A}', 'a@x'), ('${ADMIN}', 'admin@x'); insert into public.admins (user_id) values ('${ADMIN}')`)
  await db.query('insert into public.access_codes (code_hash, label) values ($1, $2)', [await hashCode('abcd-efgh'), 'Alex'])
})

test('browser roles cannot read code hashes or write codes; only admins see labels', async () => {
  for (const [role, uid] of [['anon', null], ['authenticated', A], ['authenticated', ADMIN]]) {
    await as(role, uid, async () => {
      await denied(db.query('select code_hash from public.access_codes'))
      await denied(db.query('select * from public.access_codes'))
      await denied(db.query(`insert into public.access_codes (code_hash) values ('${'0'.repeat(64)}')`))
    })
  }
  await as('authenticated', A, async () => assert.equal((await db.query('select label from public.access_codes')).rows.length, 0))
  await as('authenticated', ADMIN, async () => assert.deepEqual((await db.query('select label from public.access_codes')).rows, [{ label: 'Alex' }]))
})

test('only a 64-character lowercase hex hash is accepted, and each hash is unique', async () => {
  await assert.rejects(db.query(`insert into public.access_codes (code_hash) values ('abcd-efgh')`), /check constraint/)
  await assert.rejects(db.query('insert into public.access_codes (code_hash) values ($1)', [await hashCode('abcd-efgh')]), /duplicate key/)
})

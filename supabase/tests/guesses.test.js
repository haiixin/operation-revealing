// Checkpoint 4 ranked guesses: validation, cleanup, atomic save + completion, idempotency, isolation.
import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createDb } from './helpers.js'

const [A, B] = ['a0000000-0000-0000-0000-00000000000a', 'b0000000-0000-0000-0000-00000000000b']
const sha = (s) => createHash('sha256').update(s).digest('hex')

let db, as, rows, denied
const call = (uid, sql, ...args) => as('authenticated', uid, async () => (await db.query(`select ${sql} as r`, args)).rows[0].r)
const guess = (uid, names) => call(uid, 'public.submit_guesses($1)', names)
const progress = (uid) => call(uid, 'public.my_progress()')
const saved = async (name) =>
  rows(`select g.rank, g.guessed_name from public.big_guesses g join public.players p on p.id = g.player_id where p.name = $1 order by g.rank`, [name])

// Plays player `uid` up to checkpoint 4 in progress (answers 'a', 'b', 'c' for 1-3; checkpoint 2 via direct SQL).
async function reachCheckpoint4(uid, name) {
  await progress(uid)
  await call(uid, 'public.scan_checkpoint($1)', 't1')
  await call(uid, 'public.complete_checkpoint($1, $2)', 1, 'a')
  await db.query(
    `update public.player_progress set status = 'completed', arrived_at = now(), completed_at = now()
       where player_id = (select id from public.players where name = $1)
         and checkpoint_id in (select id from public.checkpoints where sequence_order in (2, 3))`,
    [name],
  )
  await db.query(
    `update public.player_progress set status = 'available'
       where player_id = (select id from public.players where name = $1)
         and checkpoint_id = (select id from public.checkpoints where sequence_order = 4)`,
    [name],
  )
}

before(async () => {
  ;({ db, as, rows, denied } = await createDb())
  await db.exec(`
    insert into auth.users (id, email) values ('${A}', 'a@x'), ('${B}', 'b@x');
    insert into public.players (auth_user_id, name) values ('${A}', 'Player A'), ('${B}', 'Player B');
  `)
  for (const [n, t] of [[1, 't1'], [4, 't4']]) await db.query('update public.checkpoints set tag_token_hash = $1 where sequence_order = $2', [sha(t), n])
  await db.query(
    'insert into public.challenge_answers (checkpoint_id, answer_hash) select id, $1 from public.checkpoints where sequence_order = 1',
    [sha('a')],
  )
  await reachCheckpoint4(A, 'Player A')
  await reachCheckpoint4(B, 'Player B')
})

test('guesses are rejected until checkpoint 4 has been scanned', async () => {
  assert.equal((await guess(A, ['Alex'])).reason, 'not_in_progress')
  assert.deepEqual(await saved('Player A'), [])
  await call(A, 'public.scan_checkpoint($1)', 't4')
})

test('empty, blank, oversized and overlong submissions are rejected and save nothing', async () => {
  assert.equal((await guess(A, [])).reason, 'no_guesses')
  assert.equal((await guess(A, ['', '   ', '\t'])).reason, 'no_guesses')
  assert.equal((await guess(A, null)).reason, 'no_guesses')
  assert.equal((await guess(A, Array.from({ length: 21 }, (_, i) => `Name ${i}`))).reason, 'too_many')
  assert.equal((await guess(A, ['x'.repeat(61)])).reason, 'invalid')
  assert.deepEqual(await saved('Player A'), [])
  assert.equal((await progress(A)).checkpoints[4].status, 'in_progress')
})

test('a valid submission is saved in order, cleaned, and readies the reveal', async () => {
  assert.deepEqual(await guess(A, ['  Sam ', '', 'Jordan', 'sam', 'Riley']), { ok: true })
  assert.deepEqual(await saved('Player A'), [
    { rank: 1, guessed_name: 'Sam' },
    { rank: 2, guessed_name: 'Jordan' },
    { rank: 3, guessed_name: 'Riley' },
  ])
  const p = await progress(A)
  assert.equal(p.checkpoints[4].status, 'completed')
  assert.equal(p.gameStatus, 'ready_for_reveal')
  assert.equal((await rows(`select count(*)::int n from public.game_events where event_type = 'guess_submitted'`))[0].n, 1)
})

test('submitting again is idempotent and keeps the first guesses', async () => {
  assert.deepEqual(await guess(A, ['Someone Else']), { ok: true })
  assert.equal((await saved('Player A')).length, 3)
  assert.equal((await rows(`select count(*)::int n from public.game_events where event_type = 'guess_submitted'`))[0].n, 1)
})

test("one player's guesses never touch another's", async () => {
  assert.deepEqual(await saved('Player B'), [])
  assert.equal((await progress(B)).gameStatus, 'active')
  await call(B, 'public.scan_checkpoint($1)', 't4')
  assert.deepEqual(await guess(B, ['Taylor']), { ok: true })
  assert.deepEqual(await saved('Player B'), [{ rank: 1, guessed_name: 'Taylor' }])
  assert.equal((await saved('Player A')).length, 3)
})

test('browser roles cannot write guesses directly or call submit_guesses anonymously', async () => {
  await as('authenticated', A, async () => {
    await denied(db.query(`insert into public.big_guesses (player_id, rank, guessed_name) values (gen_random_uuid(), 1, 'x')`))
  })
  await as('anon', null, async () => denied(db.query(`select public.submit_guesses(array['x'])`)))
})

// Admin actions: authorization, unlock, reset cascade (incl. guesses), finish.
import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { createDb } from './helpers.js'

const [A, ADMIN] = ['a0000000-0000-0000-0000-00000000000a', 'ad000000-0000-0000-0000-0000000000ad']
const P = 'a1000000-0000-0000-0000-000000000001'

let db, as, rows
const call = (uid, sql, ...args) => as('authenticated', uid, async () => (await db.query(`select ${sql} as r`, args)).rows[0].r)
const status = async () =>
  (await rows(`select c.sequence_order n, pp.status, pp.completed_at from public.player_progress pp
     join public.checkpoints c on c.id = pp.checkpoint_id where pp.player_id = $1 order by 1`, [P]))

before(async () => {
  ;({ db, as, rows } = await createDb())
  await db.exec(`
    insert into auth.users (id, email) values ('${A}', 'a@x'), ('${ADMIN}', 'admin@x');
    insert into public.admins (user_id) values ('${ADMIN}');
    insert into public.players (id, auth_user_id, name) values ('${P}', '${A}', 'Player A');
  `)
  await call(A, 'public.my_progress()') // creates the progress rows
})

test('only admins can use the admin actions', async () => {
  for (const [sql, args] of [['public.admin_unlock($1, 2)', [P]], ['public.admin_reset($1, 1)', [P]], ['public.admin_finish($1)', [P]]]) {
    assert.equal((await call(A, sql, ...args)).reason, 'not_admin')
  }
  assert.deepEqual((await status()).map((r) => r.status), ['available', 'locked', 'locked', 'locked'])
})

test('unlock acts as the scan: the target goes to in_progress, earlier unplayed stops are skipped, started ones refused', async () => {
  assert.equal((await call(ADMIN, 'public.admin_unlock($1, 3)', P)).ok, true) // 1 available, 2 locked: both skipped
  assert.deepEqual((await status()).map((r) => r.status), ['skipped', 'skipped', 'in_progress', 'locked'])
  assert.equal((await call(ADMIN, 'public.admin_unlock($1, 4)', P)).ok, true) // 3 was in progress: skipped too
  assert.deepEqual((await status()).map((r) => r.status), ['skipped', 'skipped', 'skipped', 'in_progress'])
  assert.equal((await call(ADMIN, 'public.admin_unlock($1, 4)', P)).reason, 'already_started')
  assert.equal((await call(ADMIN, 'public.admin_unlock($1, 9)', P)).reason, 'unknown_checkpoint')
  const [p] = await rows('select game_status, current_checkpoint_order o, started_at is not null started from public.players')
  assert.deepEqual(p, { game_status: 'active', o: 4, started: true })
  const [e] = await rows(`select details from public.game_events where event_type = 'admin_override' order by created_at limit 1`)
  assert.equal(e.details.skipped, 2)
})

test('a skipped checkpoint cannot be scanned until it is reset', async () => {
  await db.query(`update public.checkpoints set tag_token_hash = encode(sha256(convert_to('t1', 'UTF8')), 'hex') where sequence_order = 1`)
  assert.equal((await call(A, 'public.scan_checkpoint($1)', 't1')).reason, 'wrong_checkpoint')
  assert.equal((await call(ADMIN, 'public.admin_reset($1, 1)', P)).ok, true)
  assert.equal((await call(A, 'public.scan_checkpoint($1)', 't1')).ok, true)
  assert.deepEqual((await status()).map((r) => r.status), ['in_progress', 'locked', 'locked', 'locked'])
})

test('finish needs the player ready for the reveal', async () => {
  assert.equal((await call(ADMIN, 'public.admin_finish($1)', P)).reason, 'not_ready')
})

test('reset reopens that checkpoint, locks later ones, and clears guesses; finish then works once ready', async () => {
  await db.exec(`
    update public.player_progress set status = 'completed', arrived_at = now(), completed_at = now() where player_id = '${P}';
    update public.players set game_status = 'ready_for_reveal' where id = '${P}';
    insert into public.big_guesses (player_id, rank, guessed_name) values ('${P}', 1, 'Guess');
  `)
  assert.equal((await call(ADMIN, 'public.admin_finish($1)', P)).ok, true)

  assert.equal((await call(ADMIN, 'public.admin_reset($1, 3)', P)).ok, true)
  assert.deepEqual((await status()).map((r) => r.status), ['completed', 'completed', 'available', 'locked'])
  assert.equal((await status())[2].completed_at, null)
  assert.equal((await rows('select count(*)::int n from public.big_guesses'))[0].n, 0)
  const [p] = await rows('select game_status, current_checkpoint_order o, finished_at from public.players')
  assert.deepEqual(p, { game_status: 'active', o: 3, finished_at: null })
  assert.equal((await rows(`select count(*)::int n from public.game_events where event_type = 'admin_override'`))[0].n, 5)
})

test('admin creates a Little with an access code; bad and duplicate codes are refused', async () => {
  const create = (code, label) => call(ADMIN, 'public.admin_create_player($1, $2)', code, label)
  assert.equal((await create('short', 'x')).reason, 'code_too_short')
  assert.equal((await call(A, 'public.admin_create_player($1, $2)', 'long-enough-code', 'x')).reason, 'not_admin')
  assert.equal((await create('  Secret-Code-1 ', 'Sam')).ok, true)
  assert.equal((await create('secret-code-1', 'Again')).reason, 'code_taken') // same after trim + lowercase
  const [row] = await rows(`select c.code_hash = encode(sha256(convert_to('secret-code-1', 'UTF8')), 'hex') as hashed, c.label, p.name
    from public.access_codes c join public.players p on p.id = c.player_id`)
  assert.deepEqual(row, { hashed: true, label: 'Sam', name: null })
})

test('admin deletes a Little with all their data and sign-in; non-admins cannot', async () => {
  const [{ id }] = await rows(`select p.id from public.players p join public.access_codes c on c.player_id = p.id where c.label = 'Sam'`)
  assert.equal((await call(A, 'public.admin_delete_player($1)', id)).reason, 'not_admin')
  assert.equal((await call(ADMIN, 'public.admin_delete_player($1)', P)).ok, true) // Player A: has progress, events, auth user
  assert.equal((await call(ADMIN, 'public.admin_delete_player($1)', P)).reason, 'unknown_player')
  assert.equal((await rows('select count(*)::int n from public.player_progress where player_id = $1', [P]))[0].n, 0)
  assert.equal((await rows('select count(*)::int n from public.game_events where player_id = $1', [P]))[0].n, 0)
  assert.equal((await rows('select count(*)::int n from auth.users where id = $1', [A]))[0].n, 0)
  assert.equal((await rows('select count(*)::int n from auth.users where id = $1', [ADMIN]))[0].n, 1)
  assert.equal((await call(ADMIN, 'public.admin_delete_player($1)', id)).ok, true) // Sam: the code goes too
  assert.equal((await rows('select count(*)::int n from public.access_codes'))[0].n, 0)
})

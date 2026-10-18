// Server-side progression: token validation, ordering, answers, idempotency, isolation.
import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createDb } from './helpers.js'

const [A, B, NOBODY] = ['a0000000-0000-0000-0000-00000000000a', 'b0000000-0000-0000-0000-00000000000b', 'c0000000-0000-0000-0000-00000000000c']
const sha = (s) => createHash('sha256').update(s).digest('hex')
const TOKENS = { 1: 'aaaa1111', 2: 'bbbb2222', 3: 'cccc3333', 4: 'dddd4444' }
const ANSWERS = { 1: 'the trail begins here', 2: 'two', 3: 'three', 4: 'four' }
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '') // must match complete_checkpoint's normalization

let db, as, rows, denied
const call = (uid, fn, ...args) =>
  as('authenticated', uid, async () => (await db.query(`select public.${fn} as r`.replace('()', `(${args.map((_, i) => `$${i + 1}`).join(', ')})`), args)).rows[0].r)
const scan = (uid, token) => call(uid, 'scan_checkpoint()', token)
const complete = (uid, order, answer) => call(uid, 'complete_checkpoint()', order, answer)
const progress = (uid) => as('authenticated', uid, async () => (await rows('select public.my_progress() as r'))[0].r)
const status = async (uid, order) => (await progress(uid)).checkpoints[order].status
const count = async (sql) => (await rows(sql))[0].n

before(async () => {
  ;({ db, as, rows, denied } = await createDb())
  await db.exec(`
    insert into auth.users (id, email) values ('${A}', 'a@x'), ('${B}', 'b@x'), ('${NOBODY}', 'n@x');
    insert into public.players (auth_user_id, name) values ('${A}', 'Player A'), ('${B}', 'Player B');
  `)
  for (const n of [1, 2, 3, 4]) {
    await db.query('update public.checkpoints set tag_token_hash = $1 where sequence_order = $2', [sha(TOKENS[n]), n])
    await db.query(
      'insert into public.challenge_answers (checkpoint_id, answer_hash) select id, $1 from public.checkpoints where sequence_order = $2',
      [sha(norm(ANSWERS[n])), n],
    )
  }
})

test('my_progress creates one row per checkpoint, once, with only checkpoint 1 available', async () => {
  const first = await progress(A)
  await progress(A)
  assert.equal(await count(`select count(*)::int n from public.player_progress pp join public.players p on p.id = pp.player_id where p.name = 'Player A'`), 4)
  assert.equal(first.name, 'Player A')
  assert.equal(first.gameStatus, 'not_started')
  assert.deepEqual(Object.values(first.checkpoints).map((c) => c.status), ['available', 'locked', 'locked', 'locked'])
})

test('a caller with no player gets null / not_signed_in', async () => {
  assert.equal(await progress(NOBODY), null)
  assert.equal((await scan(NOBODY, TOKENS[1])).reason, 'not_signed_in')
  assert.equal((await complete(NOBODY, 1, 'x')).reason, 'not_signed_in')
})

test('invalid tokens and out-of-order scans change nothing', async () => {
  assert.equal((await scan(A, 'nope')).reason, 'invalid_token')
  assert.equal((await scan(A, '')).reason, 'invalid_token')
  assert.deepEqual(await scan(A, TOKENS[3]), { ok: false, reason: 'wrong_checkpoint', checkpointId: 3 })
  assert.equal((await progress(A)).gameStatus, 'not_started')
  assert.equal(await status(A, 3), 'locked')
})

test('scanning is idempotent: one transition, one event, timestamps fixed', async () => {
  assert.deepEqual(await scan(A, TOKENS[1].toUpperCase()), { ok: true, checkpointId: 1 }) // tokens are case-insensitive
  const once = await progress(A)
  assert.equal(await scan(A, TOKENS[1]).then((r) => r.ok), true)
  const twice = await progress(A)
  assert.deepEqual(once, twice)
  assert.equal(once.gameStatus, 'active')
  assert.ok(once.startedAt > 0 && once.checkpoints[1].arrivedAt > 0)
  assert.equal(once.checkpoints[1].status, 'in_progress')
  assert.equal(await count(`select count(*)::int n from public.game_events where event_type = 'checkpoint_scanned'`), 1)
})

test('cannot complete a checkpoint that was never scanned', async () => {
  assert.equal((await complete(A, 2, ANSWERS[2])).reason, 'not_in_progress')
  assert.equal(await status(A, 2), 'locked')
})

test('wrong answers are rejected and logged; the right answer ignores case and punctuation', async () => {
  assert.equal((await complete(A, 1, 'the trail ends here')).reason, 'wrong_answer')
  assert.equal((await complete(A, 1, '')).reason, 'wrong_answer')
  assert.equal(await status(A, 1), 'in_progress')
  assert.equal(await count(`select count(*)::int n from public.game_events where event_type = 'answer_rejected'`), 2)

  assert.deepEqual(await complete(A, 1, '  THE trail, begins here! '), { ok: true })
  const p = await progress(A)
  assert.equal(p.checkpoints[1].status, 'completed')
  assert.equal(p.checkpoints[2].status, 'available') // next unlocked
  assert.equal(p.checkpoints[3].status, 'locked')
})

test('completing again is idempotent and keeps the original completion time', async () => {
  const before = (await progress(A)).checkpoints[1].completedAt
  assert.deepEqual(await complete(A, 1, 'anything at all'), { ok: true })
  assert.equal((await progress(A)).checkpoints[1].completedAt, before)
  assert.equal(await count(`select count(*)::int n from public.game_events where event_type = 'challenge_completed'`), 1)
})

test('the next checkpoint cannot be skipped past', async () => {
  assert.equal((await scan(A, TOKENS[3])).reason, 'wrong_checkpoint')
  assert.equal((await complete(A, 3, ANSWERS[3])).reason, 'not_in_progress')
})

test('repeated wrong answers are rate limited, even if the next one is right', async () => {
  await scan(A, TOKENS[2])
  for (let i = 0; i < 10; i++) assert.equal((await complete(A, 2, 'wrong')).reason, 'wrong_answer')
  assert.equal((await complete(A, 2, ANSWERS[2])).reason, 'rate_limited')
  assert.equal(await status(A, 2), 'in_progress')
  await db.exec(`update public.game_events set created_at = now() - interval '2 minutes' where event_type = 'answer_rejected'`)
  assert.deepEqual(await complete(A, 2, ANSWERS[2]), { ok: true })
})

test('a checkpoint with no configured answer cannot be completed', async () => {
  await db.exec(`delete from public.challenge_answers where checkpoint_id = (select id from public.checkpoints where sequence_order = 3)`)
  await scan(A, TOKENS[3])
  assert.equal((await complete(A, 3, ANSWERS[3])).reason, 'no_challenge')
  await db.query(
    'insert into public.challenge_answers (checkpoint_id, answer_hash) select id, $1 from public.checkpoints where sequence_order = 3',
    [sha(norm(ANSWERS[3]))],
  )
})

test('finishing the last checkpoint makes the game ready_for_reveal', async () => {
  assert.deepEqual(await complete(A, 3, ANSWERS[3]), { ok: true })
  assert.equal((await progress(A)).gameStatus, 'active')
  await scan(A, TOKENS[4])
  assert.deepEqual(await complete(A, 4, ANSWERS[4]), { ok: true })
  assert.equal((await progress(A)).gameStatus, 'ready_for_reveal')
  assert.equal(await complete(A, 9, 'x').then((r) => r.reason), 'unknown_checkpoint')
})

test("one player's progress never affects another's", async () => {
  const b = await progress(B)
  assert.equal(b.gameStatus, 'not_started')
  assert.deepEqual(Object.values(b.checkpoints).map((c) => c.status), ['available', 'locked', 'locked', 'locked'])
  assert.equal((await scan(B, TOKENS[2])).reason, 'wrong_checkpoint')
})

test('browser roles cannot reach answers, helpers, or call the entry points anonymously', async () => {
  await as('authenticated', A, async () => {
    await denied(db.query('select * from public.challenge_answers'))
    await denied(db.query(`select public.progress_json('a1000000-0000-0000-0000-000000000001')`))
    await denied(db.query(`select public.ensure_progress('a1000000-0000-0000-0000-000000000001')`))
  })
  await as('anon', null, async () => {
    await denied(db.query('select public.my_progress()'))
    await denied(db.query(`select public.scan_checkpoint('x')`))
    await denied(db.query(`select public.complete_checkpoint(1, 'x')`))
  })
})

// Checkpoint 2 CAPTCHA: server-dealt puzzles, answer checking, completion, and lockdown of the answer key.
import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createDb } from './helpers.js'

const [A, B] = ['a0000000-0000-0000-0000-00000000000a', 'b0000000-0000-0000-0000-00000000000b']
const sha = (s) => createHash('sha256').update(s).digest('hex')
const LITTLE = ['p01', 'p02', 'p03', 'p04', 'p05']
const FRIENDS = ['p06', 'p07', 'p08', 'p09', 'p10', 'p11', 'p12']

let db, as, rows, denied
const call = (uid, sql, ...args) => as('authenticated', uid, async () => (await db.query(`select ${sql} as r`, args)).rows[0].r)
const puzzle = (uid) => call(uid, 'public.captcha_puzzle()')
const submit = (uid, selected) => call(uid, 'public.submit_captcha($1)', selected)
const status = async (uid, order) =>
  (await call(uid, 'public.my_progress()')).checkpoints[order].status
const rightAnswer = (images) => images.filter((id) => LITTLE.includes(id))

before(async () => {
  ;({ db, as, rows, denied } = await createDb())
  await db.exec(`
    insert into auth.users (id, email) values ('${A}', 'a@x'), ('${B}', 'b@x');
    insert into public.players (auth_user_id, name) values ('${A}', 'Player A'), ('${B}', 'Player B');
  `)
  for (const id of LITTLE) await db.query('insert into public.captcha_images values ($1, true)', [id])
  for (const id of FRIENDS) await db.query('insert into public.captcha_images values ($1, false)', [id])
  // Put player A at checkpoint 2 (in progress). Tokens/answers for 1 and 2 are set directly, as in progression.test.js.
  for (const n of [1, 2]) await db.query('update public.checkpoints set tag_token_hash = $1 where sequence_order = $2', [sha(`tok${n}`), n])
  await db.query(
    'insert into public.challenge_answers (checkpoint_id, answer_hash) select id, $1 from public.checkpoints where sequence_order = 1',
    [sha('one')],
  )
  await call(A, 'public.my_progress()')
  await call(A, 'public.scan_checkpoint($1)', 'tok1')
  await call(A, 'public.complete_checkpoint($1, $2)', 1, 'one')
})

test('no puzzle until checkpoint 2 has been scanned', async () => {
  assert.equal((await puzzle(A)).reason, 'not_in_progress')
  assert.equal((await submit(A, ['p01'])).reason, 'not_in_progress')
  await call(A, 'public.scan_checkpoint($1)', 'tok2')
  assert.equal(await status(A, 2), 'in_progress')
})

test('a puzzle has 9 distinct photos, 3 or 4 of the Little, and is re-dealt on request', async () => {
  const seen = new Set()
  for (let i = 0; i < 20; i++) {
    const p = await puzzle(A)
    assert.equal(p.ok, true)
    assert.equal(new Set(p.images).size, 9)
    assert.ok([3, 4].includes(rightAnswer(p.images).length))
    seen.add(p.images.join())
  }
  assert.ok(seen.size > 1)
})

test('the answer key is invisible to the browser', async () => {
  await as('authenticated', A, async () => {
    await denied(db.query('select * from public.captcha_images'))
    await denied(db.query('select * from public.captcha_puzzles'))
    await denied(db.query(`select public.finish_checkpoint('a1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 2)`))
  })
  await as('anon', null, async () => denied(db.query('select public.captcha_puzzle()')))
})

test('a wrong selection is rejected, logged, and discards the puzzle', async () => {
  const p = await puzzle(A)
  const good = rightAnswer(p.images)
  assert.equal((await submit(A, good.slice(1))).reason, 'wrong_answer') // missed one
  assert.equal((await submit(A, good)).reason, 'no_puzzle') // the old puzzle is gone, even for the right answer

  const q = await puzzle(A)
  const friend = q.images.find((id) => !LITTLE.includes(id))
  assert.equal((await submit(A, [...rightAnswer(q.images), friend])).reason, 'wrong_answer') // one too many
  assert.equal((await submit(A, ['not-a-photo'])).reason, 'no_puzzle')
  assert.equal(await status(A, 2), 'in_progress')
  assert.equal((await rows(`select count(*)::int n from public.game_events where event_type = 'answer_rejected'`))[0].n, 2)
})

test('selecting every Little photo (duplicates ignored) completes the checkpoint and unlocks the next', async () => {
  const p = await puzzle(A)
  const good = rightAnswer(p.images)
  assert.deepEqual(await submit(A, [...good, good[0]]), { ok: true })
  assert.equal(await status(A, 2), 'completed')
  assert.equal(await status(A, 3), 'available')
  assert.deepEqual(await submit(A, []), { ok: true }) // idempotent once completed
  assert.equal((await rows(`select count(*)::int n from public.game_events where event_type = 'challenge_completed'`))[0].n, 2) // checkpoints 1 and 2
})

test("complete_checkpoint can't be used to skip the CAPTCHA", async () => {
  await call(B, 'public.my_progress()')
  await call(B, 'public.scan_checkpoint($1)', 'tok1')
  await call(B, 'public.complete_checkpoint($1, $2)', 1, 'one')
  await call(B, 'public.scan_checkpoint($1)', 'tok2')
  assert.equal((await call(B, 'public.complete_checkpoint($1, $2)', 2, '')).reason, 'no_challenge')
  assert.equal((await call(B, 'public.complete_checkpoint($1, $2)', 2, 'p01')).reason, 'no_challenge')
  assert.equal(await status(B, 2), 'in_progress')
})

test('repeated wrong submissions are rate limited', async () => {
  await db.exec(`delete from public.game_events where event_type = 'answer_rejected'`) // earlier tests logged some
  for (let i = 0; i < 10; i++) {
    await puzzle(B)
    assert.equal((await submit(B, [])).reason, 'wrong_answer')
  }
  const p = await puzzle(B)
  assert.equal((await submit(B, rightAnswer(p.images))).reason, 'rate_limited')
})

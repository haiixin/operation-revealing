// RLS and constraint tests. They run the real migration files in an in-process Postgres (PGlite), with a small
// stand-in for Supabase's auth schema and roles, so no network, Docker or remote project is touched.
import test, { before } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

const db = new PGlite()
const [A, B, ADMIN] = ['a0000000-0000-0000-0000-00000000000a', 'b0000000-0000-0000-0000-00000000000b', 'ad000000-0000-0000-0000-0000000000ad']

// Run fn as a Supabase role; `uid` becomes auth.uid().
async function as(role, uid, fn) {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [uid ?? ''])
  await db.exec(`set role ${role}`)
  try {
    return await fn()
  } finally {
    await db.exec('reset role')
  }
}
const rows = async (sql) => (await db.query(sql)).rows
const denied = (p) => assert.rejects(p, /permission denied/)

before(async () => {
  // Minimal Supabase stand-ins: roles, auth.users, auth.uid(), and its default table grants.
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  `)
  const dir = new URL('../migrations/', import.meta.url)
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(new URL(f, dir), 'utf8'))

  await db.exec(`
    insert into auth.users (id, email) values ('${A}', 'a@x'), ('${B}', 'b@x'), ('${ADMIN}', 'admin@x');
    insert into public.admins (user_id) values ('${ADMIN}');
    insert into public.players (id, auth_user_id, name) values
      ('a1000000-0000-0000-0000-000000000001', '${A}', 'Player A'),
      ('b1000000-0000-0000-0000-000000000001', '${B}', 'Player B');
    insert into public.player_progress (player_id, checkpoint_id, status)
      select p.id, c.id, 'available' from public.players p, public.checkpoints c where c.sequence_order = 1;
    insert into public.big_guesses (player_id, rank, guessed_name) values
      ('a1000000-0000-0000-0000-000000000001', 1, 'Guess A'),
      ('b1000000-0000-0000-0000-000000000001', 1, 'Guess B');
    insert into public.game_events (player_id, event_type) values ('a1000000-0000-0000-0000-000000000001', 'checkpoint_scanned');
    update public.checkpoints set tag_token_hash = 'hash-' || sequence_order;
  `)
})

test('migrations seed the four checkpoints', async () => {
  assert.equal((await rows('select count(*)::int n from public.checkpoints'))[0].n, 4)
})

test('a player reads only their own player, progress and guesses', async () => {
  await as('authenticated', A, async () => {
    assert.deepEqual((await rows('select name from public.players')).map((r) => r.name), ['Player A'])
    assert.equal((await rows('select * from public.player_progress')).length, 1)
    assert.deepEqual((await rows('select guessed_name from public.big_guesses')).map((r) => r.guessed_name), ['Guess A'])
  })
})

test('a player cannot read the activity log or the admin list', async () => {
  await as('authenticated', A, async () => {
    assert.equal((await rows('select * from public.game_events')).length, 0)
    await denied(db.query('select * from public.admins'))
  })
})

test('a player cannot write progress, players or guesses', async () => {
  await as('authenticated', A, async () => {
    await denied(db.query(`update public.player_progress set status = 'completed'`))
    await denied(db.query(`update public.players set game_status = 'ready_for_reveal'`))
    await denied(db.query(`insert into public.big_guesses (player_id, rank, guessed_name) select id, 2, 'x' from public.players`))
    await denied(db.query('delete from public.big_guesses'))
    await denied(db.query(`insert into public.game_events (player_id, event_type) select id, 'x' from public.players`))
  })
})

test('a player can see checkpoint order but never the token hash', async () => {
  await as('authenticated', A, async () => {
    assert.equal((await rows('select id, sequence_order, is_enabled from public.checkpoints')).length, 4)
    await denied(db.query('select tag_token_hash from public.checkpoints'))
    await denied(db.query('select * from public.checkpoints'))
  })
})

test('anonymous visitors read nothing', async () => {
  await as('anon', null, async () => {
    await denied(db.query('select * from public.players'))
    await denied(db.query('select * from public.player_progress'))
    await denied(db.query('select * from public.checkpoints'))
  })
})

test('is_admin is true only for allowlisted users and unavailable to anon', async () => {
  const check = async (role, uid) => as(role, uid, async () => (await rows('select public.is_admin() as ok'))[0].ok)
  assert.equal(await check('authenticated', ADMIN), true)
  assert.equal(await check('authenticated', A), false)
  await as('anon', null, () => denied(db.query('select public.is_admin()')))
})

test('an admin reads every player, progress row, guess and event but still cannot write', async () => {
  await as('authenticated', ADMIN, async () => {
    assert.equal((await rows('select * from public.players')).length, 2)
    assert.equal((await rows('select * from public.player_progress')).length, 2)
    assert.equal((await rows('select * from public.big_guesses')).length, 2)
    assert.equal((await rows('select * from public.game_events')).length, 1)
    await denied(db.query(`update public.players set game_status = 'finished'`))
  })
})

test('the service role (server code) can write and read the token hash', async () => {
  await as('service_role', null, async () => {
    await db.query(`insert into public.big_guesses (player_id, rank, guessed_name) values ('a1000000-0000-0000-0000-000000000001', 2, 'Server guess')`)
    assert.equal((await rows('select tag_token_hash from public.checkpoints where sequence_order = 1'))[0].tag_token_hash, 'hash-1')
  })
})

test('constraints reject bad data', async () => {
  const P = 'a1000000-0000-0000-0000-000000000001'
  const cp = (await rows('select id from public.checkpoints where sequence_order = 1'))[0].id
  await assert.rejects(db.query(`insert into public.player_progress (player_id, checkpoint_id) values ('${P}', '${cp}')`), /duplicate key/)
  await assert.rejects(db.query(`insert into public.players (name) values ('   ')`), /check constraint/)
  await assert.rejects(db.query(`insert into public.players (name, game_status) values ('x', 'won')`), /check constraint/)
  await assert.rejects(db.query(`insert into public.big_guesses (player_id, rank, guessed_name) values ('${P}', 1, 'dup rank')`), /duplicate key/)
  await assert.rejects(db.query(`insert into public.big_guesses (player_id, rank, guessed_name) values ('${P}', 9, '  ')`), /check constraint/)
  await assert.rejects(db.query(`update public.player_progress set status = 'completed' where checkpoint_id = '${cp}'`), /check constraint/)
  await assert.rejects(db.query(`update public.checkpoints set tag_token_hash = 'hash-2' where sequence_order = 1`), /duplicate key/)
})

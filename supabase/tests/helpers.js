// Shared test harness: an in-process Postgres (PGlite) with the real migration files applied on top of a small
// stand-in for Supabase's roles and auth schema. No network, Docker or remote project involved.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

export async function createDb() {
  const db = new PGlite()
  await db.exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text);
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant execute on functions to anon, authenticated, service_role, public;
  `)
  const dir = new URL('../migrations/', import.meta.url)
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(new URL(f, dir), 'utf8'))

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
  const rows = async (sql, params) => (await db.query(sql, params)).rows
  const denied = (p) => assert.rejects(p, /permission denied/)
  return { db, as, rows, denied }
}

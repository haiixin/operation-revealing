-- Row Level Security for the core tables.
--
-- Model: browser roles (anon, authenticated) can only READ their own rows. They get no INSERT/UPDATE/DELETE
-- at all, so progress, status and guesses can only change through server-side code (Edge Functions with the
-- service role, or SECURITY DEFINER functions added in a later migration). The service role bypasses RLS.
-- Admins are signed-in users listed in public.admins (server-maintained). Admins get read access here;
-- admin writes (overrides, finishing the game) also go through the server, which must log an event.

alter table public.players         enable row level security;
alter table public.checkpoints     enable row level security;
alter table public.player_progress enable row level security;
alter table public.big_guesses     enable row level security;
alter table public.game_events     enable row level security;
alter table public.admins          enable row level security; -- no policies: only the service role and is_admin() can see it

-- Is the caller on the allowlist? SECURITY DEFINER so it can read `admins` without exposing the table.
create function public.is_admin() returns boolean
  language sql stable security definer set search_path = ''
  as $$ select exists (select 1 from public.admins where user_id = (select auth.uid())) $$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Start from zero privileges (Supabase grants broad defaults), then grant back only what is needed.
revoke all on public.players, public.checkpoints, public.player_progress, public.big_guesses, public.game_events, public.admins
  from anon, authenticated;

grant select on public.players, public.player_progress, public.big_guesses, public.game_events to authenticated;
-- Checkpoints: only non-sensitive columns. tag_token_hash is never readable from the browser.
grant select (id, sequence_order, is_enabled) on public.checkpoints to authenticated;

-- players: a player sees their own row.
create policy "players read own" on public.players
  for select to authenticated
  using (auth_user_id = (select auth.uid()));
create policy "admin reads players" on public.players
  for select to authenticated
  using ((select public.is_admin()));

-- checkpoints: structure only, same for everyone signed in.
create policy "checkpoints readable" on public.checkpoints
  for select to authenticated
  using (true);

-- player_progress: own rows only.
create policy "progress read own" on public.player_progress
  for select to authenticated
  using (player_id in (select id from public.players where auth_user_id = (select auth.uid())));
create policy "admin reads progress" on public.player_progress
  for select to authenticated
  using ((select public.is_admin()));

-- big_guesses: own rows only.
create policy "guesses read own" on public.big_guesses
  for select to authenticated
  using (player_id in (select id from public.players where auth_user_id = (select auth.uid())));
create policy "admin reads guesses" on public.big_guesses
  for select to authenticated
  using ((select public.is_admin()));

-- game_events: admin only (activity feed). Players never see event data.
create policy "admin reads events" on public.game_events
  for select to authenticated
  using ((select public.is_admin()));

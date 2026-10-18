-- Core tables for Operation: Revealing (see DATA_MODEL.md and DATABASE.md).
-- Deliberately uses plain `create table` (no IF NOT EXISTS): if any of these already exist on the
-- remote project, the migration fails and rolls back instead of silently diverging.
-- Does not touch the `storage` schema, so existing buckets and uploaded images are left alone.

create table public.players (
  id                 uuid primary key default gen_random_uuid(),
  -- Nullable until the player signs in; set null (not cascade) so deleting an auth user keeps the game record.
  auth_user_id       uuid unique references auth.users (id) on delete set null,
  name               text not null check (length(btrim(name)) > 0),
  current_checkpoint_order integer check (current_checkpoint_order >= 1), -- a checkpoints.sequence_order
  game_status        text not null default 'not_started'
                       check (game_status in ('not_started', 'active', 'ready_for_reveal', 'finished')),
  started_at         timestamptz,
  finished_at        timestamptz,
  location_consent   boolean not null default false, -- GPS only with explicit consent (not used yet)
  created_at         timestamptz not null default now(),
  check (finished_at is null or started_at is null or finished_at >= started_at)
);

create table public.checkpoints (
  id             uuid primary key default gen_random_uuid(),
  name           text not null check (length(btrim(name)) > 0),
  sequence_order integer not null unique check (sequence_order >= 1),
  is_enabled     boolean not null default true,
  -- SHA-256 of the random NFC token; never the token itself. Null while developing. Not readable by browser roles.
  tag_token_hash text unique
);
comment on column public.checkpoints.tag_token_hash is 'Server-side only. Browser roles have no SELECT on this column.';

create table public.player_progress (
  id             uuid primary key default gen_random_uuid(),
  player_id      uuid not null references public.players (id) on delete cascade,
  checkpoint_id  uuid not null references public.checkpoints (id) on delete restrict,
  status         text not null default 'locked'
                   check (status in ('locked', 'available', 'in_progress', 'completed')),
  arrived_at     timestamptz,
  completed_at   timestamptz,
  hints_used     integer not null default 0 check (hints_used >= 0),
  used_fallback  boolean not null default false,
  -- One row per player per checkpoint, so repeated scans cannot create duplicate progress.
  unique (player_id, checkpoint_id),
  -- Timestamps must agree with status.
  check ((status = 'completed') = (completed_at is not null)),
  check (status in ('locked', 'available') or arrived_at is not null)
);
create index player_progress_checkpoint_id_idx on public.player_progress (checkpoint_id);

create table public.big_guesses (
  id            uuid primary key default gen_random_uuid(),
  player_id     uuid not null references public.players (id) on delete cascade,
  rank          integer not null check (rank >= 1),
  guessed_name  text not null check (length(btrim(guessed_name)) > 0),
  submitted_at  timestamptz not null default now(),
  -- No duplicate ranks within a player's submission.
  unique (player_id, rank)
);

create table public.game_events (
  id             uuid primary key default gen_random_uuid(),
  player_id      uuid not null references public.players (id) on delete cascade,
  checkpoint_id  uuid references public.checkpoints (id) on delete set null,
  -- e.g. checkpoint_scanned, challenge_started, challenge_completed, hint_requested, guess_submitted, admin_override
  event_type     text not null check (length(btrim(event_type)) > 0),
  details        jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now()
);
create index game_events_player_created_idx on public.game_events (player_id, created_at desc);
create index game_events_checkpoint_id_idx on public.game_events (checkpoint_id);

-- Admin allowlist (DATA_MODEL.md: "server-maintained allowlist or user roles table"). Rows are added
-- by hand or by server code; no browser role can read or write it (see the RLS migration).
create table public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- One row per private access code. Each code signs into its own player account (see the redeem-code Edge Function),
-- so several Littles can play at once with separate progress. Only the SHA-256 of a code is stored, never the code.
-- No browser role can read or write this table; the Edge Function (service role) and the SQL editor can.
create table public.access_codes (
  code_hash  text primary key check (code_hash ~ '^[0-9a-f]{64}$'), -- sha256 of the code, trimmed + lowercased
  label      text not null default '',                              -- who the code is for, shown nowhere in the app
  created_at timestamptz not null default now()
);
alter table public.access_codes enable row level security;
revoke all on public.access_codes from anon, authenticated;

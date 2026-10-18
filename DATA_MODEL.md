# Data model and backend plan

## Tables
- `players`: `id` UUID PK, `auth_user_id` UUID unique FK to auth.users, `name`, `current_checkpoint_order`, `game_status`, `started_at`, `finished_at`, `location_consent` default false. `ready_for_reveal` is distinct from `finished`.
- `checkpoints`: `id` UUID PK, `name`, `sequence_order` unique, `is_enabled`, `tag_token_hash` unique; four scan-enabled records only. Julian's is final destination, not NFC checkpoint.
- `player_progress`: `id` UUID PK, `player_id` UUID FK, `checkpoint_id` UUID FK, `status`, `arrived_at`, `completed_at`, `hints_used`, `used_fallback`; unique(player_id, checkpoint_id).
- `big_guesses`: `id` UUID PK, `player_id` UUID FK, `rank` int, `guessed_name` text, `submitted_at` timestamptz; unique(player_id,rank).
- `game_events`: `id` UUID PK, `player_id` UUID FK, `checkpoint_id` nullable UUID FK, `event_type`, `details` JSONB, `created_at`; only useful events, not taps/GPS trails.
- Optionally `location_latest` later: `player_id` PK, lat, long, accuracy_m, updated_at; opt-in and deletion policy.

## Deployment notes
Migration creates schema and RLS but does not automatically expose unsafe direct writes. The app must use securely authenticated server endpoints/Edge Functions to validate scan token, challenge answers and transitions. Admin overrides must check server-side role and log event. DO NOT grant broad insert/update to browser clients simply for convenience.

## Secret management
Generate random 128+ bit per-checkpoint tokens server-side and program opaque HTTPS URLs on NFC/QR. Save SHA-256 hash only in DB, keep raw tokens in a private one-time setup file (not in repo). Any token is copyable; prevent accidental sequence-skips rather than claim physical location proof.
Store decoder solution and authorized photo IDs in server-only environment/config; do not ship them through Vite. Rate limit repeated answer submissions. Frontend challenge config (grid size, required_shakes=17, styling) can live in `src/data/challenges.ts`.

## Player authentication
For prototype, use Supabase Auth email magic link for both player and admin, with admin role held in a server-maintained allowlist or user roles table. Do not rely on a shared page password as authentication. If one-time access codes are later needed, redeem them in a backend function that issues/links an authenticated session.

## Suggested API contracts
- `POST /api/start` -> session + current state
- `POST /api/scan` `{ token }` -> permission decision + checkpoint state
- `POST /api/complete` `{ checkpointId, answer }` -> validated transition + unlocked clue
- `POST /api/hint` `{ checkpointId }` -> hint and event
- `GET /api/me/progress` -> player state and allowed content
- `GET /api/admin/dashboard` -> progress, events, guesses (admin only)
- `POST /api/admin/override` `{ checkpointId, action, reason }` (admin only)
- `POST /api/admin/finish` (admin only)
These are conceptual contracts; implement as Vercel functions, Supabase Edge Functions, or RPC as appropriate, consistently.

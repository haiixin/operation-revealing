# Operation: Revealing — Database Specification

## Database

Supabase PostgreSQL.

Use SQL migrations for schema changes. Enable appropriate Row Level Security policies before exposing database access.

## Table: players

Fields:

- `id`: UUID, primary key
- `auth_user_id`: UUID, nullable initially, unique reference to authenticated identity
- `name`: TEXT, required
- `current_checkpoint`: INTEGER, nullable
- `game_status`: TEXT / ENUM
- `started_at`: TIMESTAMPTZ, nullable
- `finished_at`: TIMESTAMPTZ, nullable
- `created_at`: TIMESTAMPTZ, default current timestamp

Allowed game statuses:
- not_started
- active
- ready_for_reveal
- finished

## Table: checkpoints

Fields:

- `id`: UUID, primary key
- `name`: TEXT, required
- `sequence_order`: INTEGER, unique
- `is_enabled`: BOOLEAN, default true
- `tag_token_hash`: TEXT, nullable during development

There are four NFC checkpoints.

The final meeting destination is not an NFC checkpoint.

## Table: player_progress

Fields:

- `id`: UUID, primary key
- `player_id`: UUID, foreign key to players.id
- `checkpoint_id`: UUID, foreign key to checkpoints.id
- `status`: TEXT / ENUM
- `arrived_at`: TIMESTAMPTZ, nullable
- `completed_at`: TIMESTAMPTZ, nullable
- `hints_used`: INTEGER, default 0
- `used_fallback`: BOOLEAN, default false

Unique constraint:
- (player_id, checkpoint_id)

Allowed statuses:
- locked
- available
- in_progress
- completed

## Table: big_guesses

Fields:

- `id`: UUID, primary key
- `player_id`: UUID, foreign key to players.id
- `rank`: INTEGER, required
- `guessed_name`: TEXT, required
- `submitted_at`: TIMESTAMPTZ, default current timestamp

Prevent blank names and duplicate ranks for the same player's finalized submission.

## Optional table: game_events

Fields:

- `id`: UUID, primary key
- `player_id`: UUID, foreign key to players.id
- `checkpoint_id`: UUID, nullable foreign key
- `event_type`: TEXT
- `event_data`: JSONB, default empty object
- `created_at`: TIMESTAMPTZ, default current timestamp

Record meaningful events such as:
- checkpoint_scanned
- challenge_started
- challenge_completed
- hint_requested
- guess_submitted
- admin_override

## Backend progression rules

1. Authenticate the player.
2. Validate the NFC token presented to the scan endpoint.
3. Look up the associated checkpoint.
4. Confirm it is enabled.
5. Confirm that checkpoint is currently available.
6. Atomically transition the checkpoint to in_progress.
7. Verify the mini-game completion according to challenge type.
8. Atomically mark that checkpoint completed and unlock the next checkpoint.
9. If the final guessing challenge is completed, transition the player to ready_for_reveal.

Repeated requests should be idempotent.

Never let the browser directly update arbitrary player progress records.

## Security

- Use a secure session model for the player.
- Validate private access codes on the server; do not embed the code as a frontend secret.
- Use separately authenticated admin access.
- Enable Row Level Security.
- Players may read only their authorized progress and guesses.
- Players may not directly modify protected status fields.
- Admin operations require server-side authorization.
- Never expose secret or service-role keys to the frontend.
- Store only hashes of random NFC checkpoint tokens in protected database fields.
- Challenge solutions must not be exposed to the player before completion.
- Use HTTPS for deployed application URLs.

## Mini-game configuration

Store non-secret settings and display content in frontend configuration files.

Examples:
- Shake target: 17
- CAPTCHA grid: 3×3
- Challenge titles and descriptions
- Mascot dialogue
- Location riddles

Correct answers and privileged validation logic must stay server-side.

## GPS

Not required for the initial prototype.

If added, require explicit consent, provide an obvious stop-sharing control, restrict access to the admin, minimize stored data, and delete location information after it is no longer needed.
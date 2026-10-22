# Operation: Revealing — Development Tasks

## Milestone 1: Project foundation

- [x] Initialize React + Vite project
- [x] Configure Tailwind CSS
- [x] Set up routing
- [x] Establish folder structure
- [x] Create basic design system
- [x] Build welcome screen
- [x] Build mission briefing screen
- [x] Build placeholder mascot
- [x] Implement mock player session
- [x] Implement mock checkpoint progression

**Acceptance criteria:** The player can start the experience and navigate to the first mission without a backend.

## Milestone 2: First mini-game

- [x] Create reusable challenge container
- [x] Implement Decoder Detective
- [x] Add answer input and feedback
- [x] Display identity clue after successful completion
- [x] Unlock Recreation Center riddle
- [x] Add local progress persistence

**Acceptance criteria:** The first checkpoint is fully playable in a browser.

## Milestone 3: Supabase integration

- [x] Create Supabase project
- [x] Configure environment variables
- [x] Create database migrations
- [x] Implement player authentication
- [x] Implement administrator authentication
- [x] Create Row Level Security policies
- [x] Implement secure checkpoint-token validation
- [x] Implement server-side progression
- [x] Store and restore checkpoint progress
- [x] Test duplicate scans and invalid progression

**Acceptance criteria:** Progress persists across refreshes, and future checkpoints cannot be unlocked prematurely.

## Milestone 4: Remaining challenges

- [x] Implement 3×3 CAPTCHA (placeholder photos; migration `20261018000200` written + tested, not yet applied)
- [x] Implement ranked identity guesses (migration `20261019000200` written + tested, not yet applied)
- [x] Store guesses in Supabase
- [x] Implement final destination (no separate screen: the case file's last row unveils Julian's)

**Acceptance criteria:** The complete game is playable end-to-end.

## Milestone 5: Admin dashboard

- [x] Display player's current checkpoint
- [x] Display checkpoint statuses
- [x] Display arrival/completion timestamps
- [x] Display final guesses
- [x] Implement realtime updates (migration `20261020000100` written + tested, not yet applied)
- [x] Implement manual checkpoint unlock
- [x] Implement challenge reset
- [x] Implement mark-as-finished control

**Acceptance criteria:** The Big can monitor and recover the experience without directly editing the database.

## Milestone 6: NFC and deployment

- [x] Deploy website (operation-revealing.vercel.app; redeploy `develop` to ship the latest changes)
- [x] Generate unique checkpoint URLs (`npm run generate-tokens`)
- [x] Program NTAG213 stickers
- [x] Generate equivalent QR codes (`npm run generate-qr` writes SVGs to git-ignored `qr-codes/`)
- [x] Test mobile Safari
- [x] Test Android Chrome
- [x] Test NFC scanning
- [x] Test motion detection
- [x] Test all checkpoint locations
- [x] Verify final reveal behavior

**Acceptance criteria:** The scavenger hunt can be completed using actual tags around campus.

## Out of scope for initial release

- Live GPS tracking
- Leaderboards
- Multiplayer
- Sophisticated analytics
- Custom augmented reality
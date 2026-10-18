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

- [ ] Create Supabase project
- [ ] Configure environment variables
- [ ] Create database migrations
- [ ] Implement player authentication
- [ ] Implement administrator authentication
- [ ] Create Row Level Security policies
- [ ] Implement secure checkpoint-token validation
- [ ] Implement server-side progression
- [ ] Store and restore checkpoint progress
- [ ] Test duplicate scans and invalid progression

**Acceptance criteria:** Progress persists across refreshes, and future checkpoints cannot be unlocked prematurely.

## Milestone 4: Remaining challenges

- [ ] Implement 3×3 CAPTCHA
- [ ] Integrate authorized photographs
- [ ] Implement CAPTCHA retry logic
- [ ] Implement Shake 17 Times
- [ ] Add motion-permission handling
- [ ] Add shake fallback
- [ ] Implement ranked identity guesses
- [ ] Store guesses in Supabase
- [ ] Implement final destination screen

**Acceptance criteria:** The complete game is playable end-to-end.

## Milestone 5: Admin dashboard

- [ ] Display player's current checkpoint
- [ ] Display checkpoint statuses
- [ ] Display arrival/completion timestamps
- [ ] Display final guesses
- [ ] Implement realtime updates
- [ ] Implement manual checkpoint unlock
- [ ] Implement challenge reset
- [ ] Implement mark-as-finished control

**Acceptance criteria:** The Big can monitor and recover the experience without directly editing the database.

## Milestone 6: NFC and deployment

- [ ] Deploy website
- [ ] Generate unique checkpoint URLs
- [ ] Program NTAG213 stickers
- [ ] Generate equivalent QR codes
- [ ] Test mobile Safari
- [ ] Test Android Chrome
- [ ] Test NFC scanning
- [ ] Test motion detection
- [ ] Test all checkpoint locations
- [ ] Verify final reveal behavior

**Acceptance criteria:** The scavenger hunt can be completed using actual tags around campus.

## Out of scope for initial release

- Live GPS tracking
- Leaderboards
- Multiplayer
- Sophisticated analytics
- Custom augmented reality
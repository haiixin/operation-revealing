# Operation: Revealing — Claude Code Instructions

## Project overview

Operation: Revealing is a mobile-first scavenger hunt web application for a personalized Cal Poly CSA Big/Little reveal.

The player travels between physical campus checkpoints, scans NFC tags or QR codes, and completes digital mini-games. Completing each checkpoint unlocks the next location's riddle.

The final destination is an in-person reveal at Julian's near Kennedy Library.

## Technology stack

- Frontend: React + Vite (JavaScript)
- Styling: Tailwind CSS
- Routing: React Router
- Backend: Supabase (PostgreSQL, Auth, Realtime)
- Hosting: Vercel
- Hardware: NTAG213 NFC stickers with QR-code backups
- Platform: Mobile-first browser application

## Engineering principles

1. Prefer simple solutions over unnecessary abstractions.
2. Use modular, reusable components.
3. Keep UI components separate from database access and game logic.
4. Store non-sensitive static game content in frontend configuration files.
5. Store player-specific data in Supabase.
6. Treat the backend as the authority for player progression.
7. Avoid introducing libraries unless they provide meaningful value.
8. Write readable, maintainable code with helpful comments.
9. Do not invent gameplay requirements absent from the project specification.
10. Work incrementally and verify each milestone.

## Security requirements

- Never expose Supabase secret or service-role keys in the frontend.
- Use Row Level Security to isolate player data.
- Validate checkpoint progression server-side.
- Validate NFC tokens server-side.
- Never trust client-submitted completion flags without appropriate validation.
- Store secret challenge answers outside public frontend bundles.
- Require separate authentication for the admin dashboard.
- Never collect GPS location without explicit consent.
- Do not expose personal location data to other players.

## Gameplay invariants

Checkpoint status transitions:

`locked → available → in_progress → completed`

Rules:

- Only the next available checkpoint can be activated.
- Scanning a valid NFC tag unlocks the corresponding mini-game.
- Completing a mini-game reveals its identity clue and the next location's riddle.
- The next checkpoint cannot be activated before the current one is completed.
- Completed checkpoints may be revisited.
- Refreshing or closing the browser must not erase saved progress.
- Repeated scans must not create duplicate progress records.
- Final identity guesses must be saved before unlocking the final destination.
- The final destination does not require NFC scanning.
- The Big's identity is revealed in person, not automatically by the website.

## UI and design

The application should feel like a playful mystery adventure, not an administrative dashboard.

Visual direction:
- Detective/mystery theme
- Friendly, slightly sarcastic mascot
- Clear mission progression
- Large mobile touch targets
- Smooth but lightweight animations
- Visually distinct challenge screens
- Clear success and error states

Support accessibility, reduced-motion preferences, and alternative controls when device sensors are unavailable.

## Development workflow

Before each major feature:

1. Read the relevant specification.
2. Explain the implementation approach.
3. Implement the smallest complete version.
4. Run available checks.
5. Fix errors.
6. Summarize changes and limitations.
7. Update `TASKS.md` to reflect completed work.

Do not make unrelated architectural changes without explanation.

## References

`PROJECT_SPEC.md` defines gameplay.

`DATABASE.md` defines persistent data and authorization.

`TASKS.md` defines implementation milestones.
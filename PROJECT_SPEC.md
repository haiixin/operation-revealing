# Operation: Revealing — Product Specification

## 1. Objective

Build an interactive campus scavenger hunt that leads a CSA Little through a series of mystery challenges before meeting their Big in person.

The experience should combine digital gameplay with physical exploration.

## 2. Player journey

1. Player travels to the Baker Einstein Statue.
2. Player scans the NFC tag or QR code.
3. Player receives access to the website.
4. Player authenticates using a private access code.
5. A mascot introduces the mission.
6. Website verifies the checkpoint and loads its mini-game.
7. Player completes the challenge.
8. Website reveals a personal clue about their Big.
9. The next location's riddle becomes available.
10. This repeats until the final identity-guessing challenge.
11. Player submits a ranked list of guesses.
12. Player receives directions to Julian's.
13. Big meets the player in person.

## 3. Checkpoints

### Checkpoint 1: Baker Einstein Statue

**Challenge:** Decoding Detective

The player receives an encoded message and a fictional substitution alphabet.

They decode the message using the provided key.

**Completion:** Correct decoded message submitted.

**Identity clue:** "Your big is in CENG. But you knew that, didn't you?"

**Next destination:** Recreation Center.

### Checkpoint 2: Recreation Center

**Challenge:** Are You Human? CAPTCHA

The player sees a 3×3 grid of photographs.

Some photos depict the Little; others depict friends.

The player selects all images depicting themselves.

Selected images receive a visible outline.

**Completion:** All correct images selected, with no incorrect selections.

Incorrect submissions generate another valid puzzle arrangement from the available image set.

**Identity clue:** "You've seen me before."

**Next destination:** University Union Mustang Statue.

Images must be provided by the project owner and used with permission.

### Checkpoint 3: UU Mustang Statue

**Challenge:** Shake 17 Times

The player shakes their phone 17 times.

Requirements:
- Use the browser DeviceMotion API.
- Provide a motion-permission button where necessary.
- Display a visible shake counter.
- Prevent accidental double-counting.
- Offer an accessible tapping alternative when motion detection fails.

**Completion:** 17 qualifying motion interactions or successful fallback completion.

**Identity clue:** "Your big likes boba."

**Next destination:** Cal Poly Sign.

### Checkpoint 4: Cal Poly Sign

**Challenge:** Who Is Your Big? Place Your Bets

The player enters a ranked list of people they believe could be their Big.

Requirements:
- Add names dynamically.
- Allow multiple guesses.
- Number each guess.
- Support reordering and removing names.
- Prevent empty submissions.
- Require at least one valid guess.
- Save the finalized ordered guesses in Supabase.

**Completion:** Player submits at least one name.

**Next destination:** Julian's near Kennedy Library.

### Final Destination: Kennedy Library / Julian's

No NFC scanning required.

The website indicates that the investigation is complete and the player should meet their mysterious Big at Julian's.

The actual identity reveal happens in person.

Do not display the Big's name or photograph as part of automatic game completion.

## 4. Mascot

A recurring mascot acts as the player's guide.

Responsibilities:
- Introduce challenges.
- Deliver location riddles.
- React to success or failure.
- Announce identity clues.
- Provide playful commentary.
- Celebrate completed checkpoints.

The mascot's final visual appearance is TBD. Initially use a replaceable placeholder illustration or character.

## 5. Progress tracking

Player checkpoint states:
- locked
- available
- in_progress
- completed

Overall game states:
- not_started
- active
- ready_for_reveal
- finished

The website must recover saved progress on reload.

Only the expected checkpoint can be started.

The final game state is set by the administrator after the in-person reveal.

## 6. Stopwatch

Display a timer showing how long the player has been participating.

The timer begins when the first checkpoint is activated.

Elapsed time should be calculated from persisted timestamps.

There is no automatic failure for exceeding a time limit.

## 7. NFC and QR

Each physical checkpoint has:
- A unique NFC tag URL.
- An equivalent QR-code URL.
- A human-readable checkpoint identifier.

The backend validates the presented token and progression state.

Reusing or sharing a checkpoint URL does not override progression restrictions.

## 8. Admin dashboard

Private dashboard for the Big.

Display:
- Player's current checkpoint.
- Checkpoint completion status.
- Arrival and completion times.
- Recent activity.
- Ranked identity guesses.
- Whether the player is ready for the reveal.

Admin actions:
- Unlock a checkpoint manually.
- Reset an individual challenge.
- Mark the game finished.

## 9. Error handling

Handle:
- Invalid NFC token.
- Wrong checkpoint scanned.
- Missing NFC tag.
- Unsupported NFC reading.
- Motion sensor unavailable.
- Permission denied.
- Lost internet connection.
- Browser refresh.
- Incorrect challenge answer.
- Duplicate submissions.

Provide friendly recovery messages and avoid permanently blocking progression.

## 10. Deferred features

Not required for the initial prototype:
- Continuous live GPS tracking.
- Advanced analytics.
- Leaderboards.
- Elaborate animations.
- Custom sound effects.
- Multiple concurrent players.

Optional GPS integration must require explicit, revocable consent and stop when the experience ends.
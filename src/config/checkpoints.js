// Static, non-secret game content. Player progress lives elsewhere (src/game).
// shortcut: demoToken is a plaintext mock; Phase 3 replaces it with server-side hashed tokens.
export const CHECKPOINTS = [
  {
    id: 1,
    name: 'Baker Einstein Statue',
    demoToken: 'baker-einstein-demo',
    riddle: null, // No riddle: the Little receives the link at this statue, so they start here.
    clue: "Your big is in CENG. But you knew that, didn't you?",
  },
  {
    id: 2,
    name: 'Recreation Center',
    demoToken: 'rec-center-demo',
    riddle: 'Next, head where Mustangs lift, swim, and sweat. Bring your best human face.',
    clue: "You've seen me before.",
  },
  {
    id: 3,
    name: 'UU Mustang Statue',
    demoToken: 'uu-mustang-demo',
    riddle: 'A bronze horse guards the Union. Go give it a proper greeting.',
    clue: 'Your big likes boba.',
  },
  {
    id: 4,
    name: 'Cal Poly Sign',
    demoToken: 'cal-poly-sign-demo',
    riddle: 'Find the sign everyone takes photos with. Time to place your bets.',
    clue: null, // Checkpoint 4 reveals no clue; it collects guesses.
  },
]

export const FINAL_DESTINATION = {
  name: "Julian's",
  hint: 'Near Kennedy Library',
}

// Checkpoint 1 challenge. Glyph i stands for the i-th letter of the alphabet.
// shortcut: the plaintext answer ships in the bundle; Phase 3 moves answer checking server-side.
// TODO(owner): placeholder message, replace with the real one.
export const DECODER = {
  glyphs: 'ΔΘΛΞΠΣΦΨΩБГДЖЗЛПФЦЧШЭЮЯЂЋЏ',
  answer: 'YOUR BIG IS IN CENG',
}

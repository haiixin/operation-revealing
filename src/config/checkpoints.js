// Static, non-secret game content. Player progress lives elsewhere (src/game).
export const CHECKPOINTS = [
  {
    id: 1,
    name: 'Baker Einstein Statue',
    riddle: null, // No riddle: the Little receives the link at this statue, so they start here.
    clue: "Your big is in CENG. But you knew that, didn't you?",
  },
  {
    id: 2,
    name: 'Recreation Center',
    riddle: "Let's get moving! Better stretch for the next location. Some come to escape their assignments, others come to escape their thoughts. Iron moves, hearts race, and the only thing heavier than the weights is tomorrow's soreness.",
    clue: "You've seen me before.",
  },
  {
    id: 3,
    name: 'UU Mustang Statue',
    riddle: "Sometimes, it’s not about reward, but the journey and the friends we made along the way. In this case, it is 100% about the reward 🤑 (you’re here to figure out your big, right?). In a place where paths cross and students gather, one Mustang stands apart from the herd. Though it has never taken a step, it has witnessed countless journeys. — That was really cringe; can you tell I got this riddle from ChatGPT?",
    clue: 'Your big likes boba.',
  },
  {
    id: 4,
    name: 'Cal Poly Sign',
    riddle: "It’s been all fun and games, litto, but it’s time to lock back in! Where students gather with hopes of productivity, only to find themselves racing against deadlines. Surrounded by books and glowing screens, caffeine fuels the endless battle against procrastination. With a familiar café named after a certain university president nearby, the lights stay on around the clock, welcoming both the dedicated and the easily distracted.",
    clue: null, // Checkpoint 4 reveals no clue; it collects guesses.
  },
]

export const FINAL_DESTINATION = {
  name: "Kennedy Library Julian's",
  hint: 'Near Kennedy Library',
  riddle:
    "It’s been all fun and games, litto, but it’s time to lock back in! Where students gather with hopes of productivity, only to find themselves racing against deadlines. Surrounded by books and glowing screens, caffeine fuels the endless battle against procrastination. With a familiar café named after a certain university president nearby, the lights stay on around the clock, welcoming both the dedicated and the easily distracted.",
}

export const SHAKE_TARGET = 17 // checkpoint 3

// Checkpoint 2 photos live in the public Supabase Storage bucket `captcha-photos`; an id is the file name with its
// extension (e.g. 'k7x2.jpg'). Which ids show the Little is stored only in the database (captcha_images).
export const captchaSrc = (id) => `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/public/captcha-photos/${id}`

// Checkpoint 1 challenge: glyph i stands for the i-th letter of the alphabet. Only the ENCODED message ships in the
// bundle; the answer is checked in the database (challenge_answers). Regenerate both with `npm run set-decoder`.
export const DECODER = {
  glyphs: 'ΔΘΛΞΠΣΦΨΩБГДЖЗЛПФЦЧШЭЮЯЂЋЏ',
  encoded: 'ЋЛЭЦ ΘΩΦ ΩЧ ΩЗ ΛΠЗΦ',
}

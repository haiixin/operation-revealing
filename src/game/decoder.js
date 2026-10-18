// Pure helpers for the Decoding Detective challenge (no React), so they can be tested and later run server-side.
const A = 'A'.charCodeAt(0)

// Glyph for a letter: the alphabet string is indexed A–Z. Anything else (spaces, punctuation) passes through.
export const glyphFor = (ch, glyphs) => (/[A-Z]/.test(ch) ? glyphs[ch.charCodeAt(0) - A] : ch)

export const encode = (plain, glyphs) => [...plain.toUpperCase()].map((ch) => glyphFor(ch, glyphs)).join('')

// Letters only, case-insensitive, so spacing and punctuation never make a correct decode "wrong".
const normalize = (s) => s.toUpperCase().replace(/[^A-Z]/g, '')
export const isCorrect = (input, answer) => normalize(input) !== '' && normalize(input) === normalize(answer)

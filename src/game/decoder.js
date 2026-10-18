// Pure helpers for the Decoding Detective challenge (no React). The answer itself is checked server-side.
const A = 'A'.charCodeAt(0)

// Glyph for a letter: the alphabet string is indexed A–Z. Anything else (spaces, punctuation) passes through.
export const glyphFor = (ch, glyphs) => (/[A-Z]/.test(ch) ? glyphs[ch.charCodeAt(0) - A] : ch)

export const encode = (plain, glyphs) => [...plain.toUpperCase()].map((ch) => glyphFor(ch, glyphs)).join('')

// Same normalization as complete_checkpoint() in the database: lowercase, keep only a-z and 0-9.
export const normalizeAnswer = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

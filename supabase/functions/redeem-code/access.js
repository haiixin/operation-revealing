// Access-code check, kept as plain JS with only web-standard APIs so it runs in Deno (the Edge Function)
// and in Node (the tests). The raw code is never stored: the function secret ACCESS_CODE_SHA256 is its hash.

const normalize = (code) => String(code ?? '').trim().toLowerCase()

export async function hashCode(code) {
  const bytes = new TextEncoder().encode(normalize(code))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// Compares hashes without exiting early, so response time does not leak how much of a guess was right.
export async function codeMatches(code, expectedHex) {
  if (!normalize(code) || !expectedHex) return false
  const a = await hashCode(code)
  const b = String(expectedHex).trim().toLowerCase()
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

// Player names are required and shown to the admin; keep them short and non-blank.
export const cleanName = (name) => {
  const n = String(name ?? '').trim()
  return n.length > 0 && n.length <= 60 ? n : null
}

// Facts that are safe to log when a code is rejected. They describe the shape of the secret and the submitted
// code (lengths, stray whitespace) but never contain either value or any part of a hash.
export function describeSecret(value) {
  const v = value ?? ''
  return {
    set: v !== '',
    length: v.length, // a SHA-256 hex digest is exactly 64
    isHex64: /^[0-9a-f]{64}$/i.test(v.trim()),
    hasEdgeWhitespace: v !== v.trim(),
    hasQuotes: /["']/.test(v),
  }
}

export function describeCode(code) {
  const c = typeof code === 'string' ? code : ''
  const t = c.trim()
  return {
    length: c.length,
    trimmedLength: t.length,
    hasEdgeWhitespace: c !== t,
    hasInnerWhitespace: /\s/.test(t),
    hasUppercase: /[A-Z]/.test(t),
    hasNonAscii: /[^ -~]/.test(t),
  }
}

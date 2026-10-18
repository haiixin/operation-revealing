// Generates a random 128-bit token per checkpoint and prints the SQL that stores only their SHA-256 hashes.
// The raw tokens and the NFC/QR URLs go to nfc-tokens.txt, which is git-ignored (see .gitignore): keep it private,
// it is what you program onto the tags. Nothing is sent anywhere; run the printed SQL yourself.
//
// Usage: npm run generate-tokens -- https://your-site.vercel.app [--force]
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, writeFileSync } from 'node:fs'
import { CHECKPOINTS } from '../src/config/checkpoints.js'

const [site, flag] = process.argv.slice(2)
const FILE = 'nfc-tokens.txt'
if (!site?.startsWith('http')) {
  console.error('Usage: npm run generate-tokens -- https://your-site.example [--force]')
  process.exit(1)
}
if (existsSync(FILE) && flag !== '--force') {
  console.error(`${FILE} already exists. Regenerating invalidates programmed tags; pass --force to overwrite it.`)
  process.exit(1)
}

const lines = []
const sql = []
for (const cp of CHECKPOINTS) {
  const token = randomBytes(16).toString('hex') // lowercase hex: survives URL/QR case changes
  const hash = createHash('sha256').update(token).digest('hex')
  lines.push(`${cp.id}  ${cp.name}\n   ${site.replace(/\/$/, '')}/scan/${token}`)
  sql.push(`update public.checkpoints set tag_token_hash = '${hash}' where sequence_order = ${cp.id};`)
}
writeFileSync(FILE, lines.join('\n\n') + '\n')
console.log(`Raw tokens and URLs written to ${FILE} (private, git-ignored).\n\nRun this SQL (hashes only):\n`)
console.log(sql.join('\n'))

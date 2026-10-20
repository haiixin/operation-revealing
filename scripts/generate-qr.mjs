// Turns the URLs in nfc-tokens.txt into one QR code per checkpoint (SVG, so they print sharp at any size).
// Output goes to qr-codes/, which is git-ignored like nfc-tokens.txt: each QR encodes a secret checkpoint token.
//
// Usage: npm run generate-qr
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import QRCode from 'qrcode'

const OUT = 'qr-codes'
// nfc-tokens.txt blocks look like: "2  Recreation Center\n   https://site/scan/<token>"
const blocks = readFileSync('nfc-tokens.txt', 'utf8').trim().split(/\n\s*\n/)

mkdirSync(OUT, { recursive: true })
for (const block of blocks) {
  const [head, url] = block.split('\n').map((l) => l.trim())
  const [id, ...words] = head.split(/\s+/)
  const name = words.join(' ').toLowerCase().replace(/[^a-z0-9]+/g, '-')
  // H = highest error correction, so a scuffed or sticker-covered code still scans.
  const svg = await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'H', margin: 4 })
  writeFileSync(`${OUT}/${id}-${name}.svg`, svg)
  console.log(`${OUT}/${id}-${name}.svg`)
}

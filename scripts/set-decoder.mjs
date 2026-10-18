// For the Decoding Detective: type the plaintext message once; this prints
//   1. the encoded message to paste into DECODER.encoded in src/config/checkpoints.js, and
//   2. SQL that stores only the answer's hash in the database.
// The plaintext is never written to disk and should not be committed. Run the printed SQL yourself.
import { createHash } from 'node:crypto'
import { createInterface } from 'node:readline/promises'
import { DECODER } from '../src/config/checkpoints.js'
import { encode, normalizeAnswer } from '../src/game/decoder.js'

const rl = createInterface({ input: process.stdin, output: process.stdout })
const message = await rl.question('Secret message: ')
rl.close()

const hash = createHash('sha256').update(normalizeAnswer(message)).digest('hex')
console.log(`\nencoded: '${encode(message, DECODER.glyphs)}'   <- paste into DECODER.encoded`)
console.log(`\nSQL:\ninsert into public.challenge_answers (checkpoint_id, answer_hash)\n  select id, '${hash}' from public.checkpoints where sequence_order = 1\n  on conflict (checkpoint_id) do update set answer_hash = excluded.answer_hash;`)

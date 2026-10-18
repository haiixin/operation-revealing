// Prints the SHA-256 the redeem-code function expects for an access code, using the function's own normalization
// (trim + lowercase). Avoids shell pitfalls: `echo` and PowerShell pipes append a newline that changes the hash.
// Usage: npm run hash-code   (type the code at the prompt; it is not saved or sent anywhere)
import { createInterface } from 'node:readline/promises'
import { hashCode } from '../supabase/functions/redeem-code/access.js'

const rl = createInterface({ input: process.stdin, output: process.stdout })
const code = await rl.question('Access code: ')
rl.close()
console.log(`\nACCESS_CODE_SHA256=${await hashCode(code)}`)
console.log('Set it with: npx supabase secrets set ACCESS_CODE_SHA256=<that value>')

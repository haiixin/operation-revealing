// Edge Function: redeem the private access code for a real Supabase Auth session.
//
// The browser sends { code, name }. This function checks the code against a secret hash, ensures the
// player's auth user and players row exist, and returns a one-time token_hash. The browser exchanges it with
// supabase.auth.verifyOtp({ token_hash, type: 'magiclink' }) and from then on holds an ordinary session,
// so RLS applies to every query it makes. The code never appears in frontend code.
//
// Required secret:  ACCESS_CODE_SHA256  (hex SHA-256 of the lowercased, trimmed code)
// Auto-injected:    SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
// Deploy with:      supabase functions deploy redeem-code --no-verify-jwt   (callers are not signed in yet)
//
// shortcut: no server-side attempt limiter, so use a long random code (16+ chars). Add a throttle table if the
// code is ever short or shared widely.
// shortcut: one shared player account (prototype is single-player); every redemption signs into the same user.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { cleanName, codeMatches, describeCode, describeSecret } from './access.js'

const PLAYER_EMAIL = 'player@operation-revealing.invalid' // never emailed; generateLink only mints a token

const cors = {
  'Access-Control-Allow-Origin': '*', // no cookies are used, so any origin may call
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

  const { code, name } = await req.json().catch(() => ({}))
  const playerName = cleanName(name)
  if (!playerName || typeof code !== 'string') return json({ error: 'bad_request' }, 400)

  const expected = Deno.env.get('ACCESS_CODE_SHA256')
  if (!expected?.trim()) {
    // A missing secret is a server problem, not a wrong code; say so instead of returning a misleading 401.
    console.error(JSON.stringify({ event: 'redeem_secret_missing', secret: 'ACCESS_CODE_SHA256' }))
    return json({ error: 'server_misconfigured' }, 500)
  }
  if (!(await codeMatches(code, expected))) {
    // Diagnostics for Supabase > Edge Functions > redeem-code > Logs. Shapes only: no code, no hash, no hash prefix.
    console.warn(JSON.stringify({
      event: 'redeem_code_rejected',
      secret: describeSecret(expected),
      misspelledSecretPresent: Deno.env.get('ACCESS_CODE_SHA_256') !== undefined, // a past typo of the secret name
      submitted: describeCode(code),
    }))
    return json({ error: 'invalid_code' }, 401)
  }

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })

  // Create the user on first use; "already registered" is expected afterwards.
  const created = await admin.auth.admin.createUser({ email: PLAYER_EMAIL, email_confirm: true })
  if (created.error && !/already|registered|exists/i.test(created.error.message)) return json({ error: 'server_error' }, 500)

  const link = await admin.auth.admin.generateLink({ type: 'magiclink', email: PLAYER_EMAIL })
  if (link.error || !link.data.user) return json({ error: 'server_error' }, 500)

  // First redemption creates the players row; later ones keep the existing name and progress.
  const { error } = await admin
    .from('players')
    .upsert({ auth_user_id: link.data.user.id, name: playerName }, { onConflict: 'auth_user_id', ignoreDuplicates: true })
  if (error) return json({ error: 'server_error' }, 500)

  return json({ token_hash: link.data.properties.hashed_token })
})

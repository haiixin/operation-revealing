// Edge Function: redeem the private access code for a real Supabase Auth session.
//
// The browser sends { code }. The player types their name afterwards (set_my_name). This function looks the code's hash up in public.access_codes, ensures that
// code's own auth user and players row exist, and returns a one-time token_hash. The browser exchanges it with
// supabase.auth.verifyOtp({ token_hash, type: 'magiclink' }) and from then on holds an ordinary session,
// so RLS applies to every query it makes. The code never appears in frontend code.
//
// Codes:            rows in public.access_codes, created from the admin dashboard; each code belongs to its own player.
// Legacy secret:    ACCESS_CODE_SHA256 (optional) still works and keeps signing into the original shared account,
//                   so progress made before access_codes existed is not lost. Remove it once it is no longer needed.
// Auto-injected:    SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
// Deploy with:      supabase functions deploy redeem-code --no-verify-jwt   (callers are not signed in yet)
//
// shortcut: no server-side attempt limiter, so use a long random code (16+ chars). Add a throttle table if the
// code is ever short or shared widely.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { codeMatches, describeCode, describeSecret, hashCode } from './access.js'

const LEGACY_EMAIL = 'player@operation-revealing.invalid' // the original shared account; never emailed (generateLink only mints a token)

const cors = {
  'Access-Control-Allow-Origin': '*', // no cookies are used, so any origin may call
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

  const { code } = await req.json().catch(() => ({}))
  if (typeof code !== 'string') return json({ error: 'bad_request' }, 400)

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  })

  // Each registered code has its own account, named after the code's hash, so players never share progress.
  const codeHash = await hashCode(code)
  const { data: row, error: lookupError } = await admin.from('access_codes').select('code_hash, player_id').eq('code_hash', codeHash).maybeSingle()
  if (lookupError) return json({ error: 'server_error' }, 500)

  let email = row ? `player-${codeHash.slice(0, 32)}@operation-revealing.invalid` : null
  if (!email) {
    // Not a registered code: accept only the legacy shared code, if that secret is still set.
    const legacy = Deno.env.get('ACCESS_CODE_SHA256')
    if (legacy?.trim() && (await codeMatches(code, legacy))) email = LEGACY_EMAIL
  }
  if (!email) {
    // Diagnostics for Supabase > Edge Functions > redeem-code > Logs. Shapes only: no code, no hash, no hash prefix.
    console.warn(JSON.stringify({
      event: 'redeem_code_rejected',
      secret: describeSecret(Deno.env.get('ACCESS_CODE_SHA256')),
      submitted: describeCode(code),
    }))
    return json({ error: 'invalid_code' }, 401)
  }

  // Create the user on first use; "already registered" is expected afterwards.
  const created = await admin.auth.admin.createUser({ email, email_confirm: true })
  if (created.error && !/already|registered|exists/i.test(created.error.message)) return json({ error: 'server_error' }, 500)

  const link = await admin.auth.admin.generateLink({ type: 'magiclink', email })
  if (link.error || !link.data.user) return json({ error: 'server_error' }, 500)

  // A code made in the dashboard already has its player row: attach the sign-in account on first use.
  // The legacy shared code has none, so its row is created here (without a name). Later redemptions change nothing.
  const { error } = row?.player_id
    ? await admin.from('players').update({ auth_user_id: link.data.user.id }).eq('id', row.player_id).is('auth_user_id', null)
    : await admin.from('players').upsert({ auth_user_id: link.data.user.id }, { onConflict: 'auth_user_id', ignoreDuplicates: true })
  if (error) return json({ error: 'server_error' }, 500)

  return json({ token_hash: link.data.properties.hashed_token })
})

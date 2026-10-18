import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

// Public values only. If they are missing the app fails closed (auth screens show an error) instead of faking a login.
export const isConfigured = Boolean(url && key)

// Players and the admin get separate clients with separate storage keys, so signing in as one never replaces
// the other's session. Only the admin client reads magic-link tokens from the URL.
const make = (storageKey, detectSessionInUrl) =>
  isConfigured ? createClient(url, key, { auth: { storageKey, detectSessionInUrl } }) : null

export const supabase = make('sb-player', false)
export const adminSupabase = make('sb-admin', true)

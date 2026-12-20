import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim()
const supabaseKey = (
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined
)?.trim()

function createSupabaseClient(): SupabaseClient | null {
  if (!supabaseUrl || !supabaseKey) {
    if (import.meta.env.DEV) {
      console.info(
        '[Supabase] No VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY found. Running local-only with browser storage.'
      )
    }
    return null
  }
  try {
    // Reject placeholder or malformed values instead of throwing at module load.
    new URL(supabaseUrl)
    return createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  } catch (error) {
    if (import.meta.env.DEV) {
      console.warn('[Supabase] Config is not a usable URL. Running local-only.', error)
    }
    return null
  }
}

/**
 * Null when the app has no Supabase configuration, which is the normal state for
 * a fresh clone without a .env file. Every caller must treat null as "local-only".
 */
export const supabase = createSupabaseClient()

export const isSupabaseConfigured = supabase !== null

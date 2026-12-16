import { createClient as createSupabaseClient, SupabaseClient } from '@supabase/supabase-js'
import {
  PLACEHOLDER_SUPABASE_KEY,
  PLACEHOLDER_SUPABASE_URL,
  createMockSupabaseFetch,
} from './mock'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

let warnedMissingConfig = false
let client: SupabaseClient | null = null

/**
 * Anon client with no cookies/session, used only for publicly readable data
 * (verified doctors, specialties, hospitals) so responses can be cached with ISR.
 * RLS already restricts these tables to public/verified rows.
 */
export function createPublicClient(): SupabaseClient {
  if (!client) {
    if (!supabaseUrl || !supabaseKey) {
      if (!warnedMissingConfig) {
        warnedMissingConfig = true
        console.warn(
          '[MyDoctor] Supabase environment variables are missing (NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY). Using offline mock fallback until they are set.'
        )
      }
      client = createSupabaseClient(PLACEHOLDER_SUPABASE_URL, PLACEHOLDER_SUPABASE_KEY, {
        global: { fetch: createMockSupabaseFetch() },
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      })
      return client
    }

    client = createSupabaseClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    })
  }
  return client
}

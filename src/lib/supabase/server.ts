import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { Database } from '@/types/database'
import { getSupabaseEnv } from './env'

/**
 * Creates a per-request Supabase SSR client bound to Next.js App Router request cookies.
 * Always call inside Server Components, Server Actions, or Route Handlers.
 */
export async function createSupabaseServerClient() {
  const { url, anonKey } = getSupabaseEnv()
  const cookieStore = await cookies()

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          for (const cookie of cookiesToSet) {
            cookieStore.set(cookie.name, cookie.value, cookie.options)
          }
        } catch {
          // Called during Server Component render where cookies cannot be mutated directly.
        }
      },
    },
  })
}

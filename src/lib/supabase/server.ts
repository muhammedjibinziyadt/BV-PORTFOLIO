import { createServerClient } from '@supabase/ssr'
import { getCookies, setCookie } from '@tanstack/react-start/server'
import type { Database } from '@/types/database'
import { getSupabaseEnv } from './env'

/**
 * Creates a per-request Supabase SSR client bound to TanStack Start request/response cookies.
 * Always call inside server functions / server loaders — never share across requests.
 */
export function createSupabaseServerClient() {
  const { url, anonKey } = getSupabaseEnv()

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return Object.entries(getCookies()).map(([name, value]) => ({
          name,
          value,
        }))
      },
      setAll(cookies) {
        for (const cookie of cookies) {
          setCookie(cookie.name, cookie.value, cookie.options)
        }
      },
    },
  })
}

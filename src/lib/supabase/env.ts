export interface SupabaseEnvConfig {
  url: string
  anonKey: string
}

function readSupabaseUrl(): string | undefined {
  const val =
    process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL
  return typeof val === 'string' && val.trim().length > 0
    ? val.trim()
    : undefined
}

function readSupabaseAnonKey(): string | undefined {
  const val =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY
  return typeof val === 'string' && val.trim().length > 0
    ? val.trim()
    : undefined
}

export function isSupabaseConfigured(): boolean {
  const url = readSupabaseUrl()
  const anonKey = readSupabaseAnonKey()
  if (!url || !anonKey) return false
  if (url.includes('your-project-id')) return false
  if (anonKey.includes('your-supabase-anon')) return false
  return true
}

export function getSupabaseEnv(): SupabaseEnvConfig {
  const url = readSupabaseUrl()
  const anonKey = readSupabaseAnonKey()

  if (!url || !anonKey) {
    const missing: string[] = []
    if (!url) missing.push('NEXT_PUBLIC_SUPABASE_URL')
    if (!anonKey) missing.push('NEXT_PUBLIC_SUPABASE_ANON_KEY')

    throw new Error(
      `Supabase is not configured. Missing environment variable(s): ${missing.join(', ')}. Copy .env.example to .env.local and provide your Supabase Project URL and Anon/Publishable Key.`,
    )
  }

  return { url, anonKey }
}

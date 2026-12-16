export interface SupabaseEnvConfig {
  url: string
  anonKey: string
}

function readEnvValue(key: 'VITE_SUPABASE_URL' | 'VITE_SUPABASE_ANON_KEY'): string | undefined {
  const viteValue =
    typeof import.meta !== 'undefined' && import.meta.env
      ? import.meta.env[key]
      : undefined

  if (typeof viteValue === 'string' && viteValue.trim().length > 0) {
    return viteValue.trim()
  }

  if (typeof process !== 'undefined' && process.env) {
    const procValue = process.env[key]
    if (typeof procValue === 'string' && procValue.trim().length > 0) {
      return procValue.trim()
    }
  }

  return undefined
}

export function isSupabaseConfigured(): boolean {
  const url = readEnvValue('VITE_SUPABASE_URL')
  const anonKey = readEnvValue('VITE_SUPABASE_ANON_KEY')
  if (!url || !anonKey) return false
  if (url.includes('your-project-id')) return false
  if (anonKey.includes('your-supabase-anon')) return false
  return true
}

export function getSupabaseEnv(): SupabaseEnvConfig {
  const url = readEnvValue('VITE_SUPABASE_URL')
  const anonKey = readEnvValue('VITE_SUPABASE_ANON_KEY')

  if (!url || !anonKey) {
    const missing: string[] = []
    if (!url) missing.push('VITE_SUPABASE_URL')
    if (!anonKey) missing.push('VITE_SUPABASE_ANON_KEY')

    throw new Error(
      `Supabase is not configured. Missing environment variable(s): ${missing.join(', ')}. Copy .env.example to .env and provide your Supabase Project URL and Anon/Publishable Key.`,
    )
  }

  return { url, anonKey }
}

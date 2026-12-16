import type { SupabaseClient, User } from '@supabase/supabase-js'
import type { AdminProfile, Database } from '@/types/database'
import { adminSignInSchema, type AdminSignInInput } from '@/lib/schemas/auth'
import { mapSupabaseError, ServiceError } from './errors'

export interface AdminSession {
  user: User
  profile: AdminProfile
}

/**
 * Verifies the currently authenticated Supabase user and confirms they hold
 * an active record in public.admin_profiles.
 */
export async function getCurrentAdminSession(
  supabase: SupabaseClient<Database>,
): Promise<AdminSession | null> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return null
  }

  const { data: profile, error: profileError } = await supabase
    .from('admin_profiles')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle()

  if (profileError) {
    throw mapSupabaseError(profileError, 'Failed to verify admin profile')
  }

  if (!profile) {
    return null
  }

  return { user, profile }
}

/**
 * Enforces authenticated admin privileges before any privileged operation.
 */
export async function requireAdmin(
  supabase: SupabaseClient<Database>,
): Promise<AdminSession> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    throw new ServiceError(
      'UNAUTHORIZED',
      'Authentication required to access admin resources.',
    )
  }

  const { data: profile, error: profileError } = await supabase
    .from('admin_profiles')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle()

  if (profileError) {
    throw mapSupabaseError(profileError, 'Failed to verify admin privileges')
  }

  if (!profile) {
    throw new ServiceError(
      'FORBIDDEN',
      'Your account does not have administrator privileges.',
    )
  }

  return { user, profile }
}

export async function signInAdmin(
  supabase: SupabaseClient<Database>,
  input: AdminSignInInput,
): Promise<AdminSession> {
  const parsed = adminSignInSchema.safeParse(input)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid login credentials.',
      parsed.error.issues,
    )
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  })

  if (error || !data.user) {
    throw new ServiceError(
      'UNAUTHORIZED',
      error?.message ?? 'Invalid email or password.',
    )
  }

  const { data: profile, error: profileError } = await supabase
    .from('admin_profiles')
    .select('*')
    .eq('user_id', data.user.id)
    .maybeSingle()

  if (profileError) {
    await supabase.auth.signOut()
    throw mapSupabaseError(profileError, 'Failed to verify admin profile')
  }

  if (!profile) {
    await supabase.auth.signOut()
    throw new ServiceError(
      'FORBIDDEN',
      'Access denied. This account is not registered as an administrator.',
    )
  }

  return { user: data.user, profile }
}

export async function signOutAdmin(
  supabase: SupabaseClient<Database>,
): Promise<void> {
  const { error } = await supabase.auth.signOut()
  if (error) {
    throw new ServiceError('DATABASE_ERROR', error.message, error)
  }
}

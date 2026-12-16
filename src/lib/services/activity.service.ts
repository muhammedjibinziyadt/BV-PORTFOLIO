import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  ActivityEntityType,
  AdminActivityLog,
  Database,
  Json,
} from '@/types/database'
import { requireAdmin } from './auth.service'
import { mapSupabaseError } from './errors'

export async function logAdminActivity(
  supabase: SupabaseClient<Database>,
  params: {
    action: string
    entityType: ActivityEntityType
    entityId?: string | null
    entityLabel: string
    metadata?: Record<string, unknown>
  },
): Promise<void> {
  try {
    const session = await requireAdmin(supabase)
    await supabase.from('admin_activity_logs').insert({
      actor_user_id: session.user.id,
      actor_email: session.profile.email,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      entity_label: params.entityLabel,
      metadata: (params.metadata ?? {}) as Json,
    })
  } catch {
    // Audit logging should never block the primary CMS mutation
  }
}

export async function listRecentAdminActivity(
  supabase: SupabaseClient<Database>,
  limit = 15,
): Promise<AdminActivityLog[]> {
  await requireAdmin(supabase)

  const { data, error } = await supabase
    .from('admin_activity_logs')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    throw mapSupabaseError(error, 'Failed to load recent admin activity')
  }

  return data ?? []
}

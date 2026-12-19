import crypto from 'node:crypto'
import type {
  ActivityEntityType,
  AdminActivityLog,
  Json,
} from '@/types/database'
import { getMongoDb } from '@/lib/mongodb'
import { requireAdmin } from './auth.service'
import { mapMongoError } from './errors'

export async function logAdminActivity(params: {
  action: string
  entityType: ActivityEntityType
  entityId?: string | null
  entityLabel: string
  metadata?: Record<string, unknown>
}): Promise<void> {
  try {
    const session = await requireAdmin()
    const db = await getMongoDb()
    const doc: AdminActivityLog = {
      id: crypto.randomUUID(),
      actor_user_id: session.user.id,
      actor_email: session.profile.email,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      entity_label: params.entityLabel,
      metadata: (params.metadata ?? {}) as Json,
      created_at: new Date().toISOString(),
    }
    await db.collection<AdminActivityLog>('admin_activity_logs').insertOne({ ...doc })
  } catch {
    // Audit logging should never block the primary CMS mutation
  }
}

export async function listRecentAdminActivity(
  limit = 15,
): Promise<AdminActivityLog[]> {
  await requireAdmin()
  try {
    const db = await getMongoDb()
    return await db
      .collection<AdminActivityLog>('admin_activity_logs')
      .find({}, { projection: { _id: 0 } })
      .sort({ created_at: -1 })
      .limit(limit)
      .toArray()
  } catch (err) {
    throw mapMongoError(err, 'Failed to load recent admin activity')
  }
}

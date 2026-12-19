import type { AdminProfile } from '@/types/database'
import { adminSignInSchema, type AdminSignInInput } from '@/lib/schemas/auth'
import {
  clearAdminSessionCookie,
  getAdminSessionCookie,
  getMongoDb,
  isMongoConfigured,
  setAdminSessionCookie,
  verifyPassword,
} from '@/lib/mongodb'
import { mapMongoError, ServiceError } from './errors'

export interface AdminUser {
  id: string
  email: string
}

export interface AdminSession {
  user: AdminUser
  profile: AdminProfile
}

interface AdminProfileDoc extends AdminProfile {
  username?: string
  password_hash?: string
}

function toAdminProfile(doc: AdminProfileDoc): AdminProfile {
  return {
    id: doc.id,
    user_id: doc.user_id,
    email: doc.email,
    role: doc.role,
    created_at: doc.created_at,
  }
}

export async function getCurrentAdminSession(): Promise<AdminSession | null> {
  if (!isMongoConfigured()) return null
  const token = await getAdminSessionCookie()
  if (!token) return null

  try {
    const db = await getMongoDb()
    const doc = await db
      .collection<AdminProfileDoc>('admin_profiles')
      .findOne({ user_id: token.uid }, { projection: { _id: 0 } })

    if (!doc) return null
    if (doc.role !== 'admin' && doc.role !== 'super_admin') return null

    const profile = toAdminProfile(doc)
    return {
      user: { id: profile.user_id, email: profile.email },
      profile,
    }
  } catch (err) {
    throw mapMongoError(err, 'Failed to verify admin profile')
  }
}

export async function requireAdmin(): Promise<AdminSession> {
  if (!isMongoConfigured()) {
    throw new ServiceError(
      'CONFIGURATION_ERROR',
      'MongoDB is not configured.',
    )
  }

  const token = await getAdminSessionCookie()
  if (!token) {
    throw new ServiceError(
      'UNAUTHORIZED',
      'Authentication required to access admin resources.',
    )
  }

  const db = await getMongoDb()
  const doc = await db
    .collection<AdminProfileDoc>('admin_profiles')
    .findOne({ user_id: token.uid }, { projection: { _id: 0 } })

  if (!doc || (doc.role !== 'admin' && doc.role !== 'super_admin')) {
    throw new ServiceError(
      'FORBIDDEN',
      'Your account does not have administrator privileges.',
    )
  }

  const profile = toAdminProfile(doc)
  return {
    user: { id: profile.user_id, email: profile.email },
    profile,
  }
}

export async function signInAdmin(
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

  const db = await getMongoDb()
  const emailLower = parsed.data.email.trim().toLowerCase()
  const doc = await db
    .collection<AdminProfileDoc>('admin_profiles')
    .findOne(
      {
        $or: [
          { email: emailLower },
          { username: emailLower.replace(/@betroverse\.com$/, '') },
        ],
      },
      { projection: { _id: 0 } },
    )

  if (!doc || !doc.password_hash) {
    throw new ServiceError('UNAUTHORIZED', 'Invalid email or password.')
  }

  const valid = verifyPassword(parsed.data.password, doc.password_hash)
  if (!valid) {
    throw new ServiceError('UNAUTHORIZED', 'Invalid email or password.')
  }

  if (doc.role !== 'admin' && doc.role !== 'super_admin') {
    throw new ServiceError(
      'FORBIDDEN',
      'Access denied. This account is not registered as an administrator.',
    )
  }

  await setAdminSessionCookie({
    uid: doc.user_id,
    email: doc.email,
    role: doc.role,
  })

  const profile = toAdminProfile(doc)
  return {
    user: { id: profile.user_id, email: profile.email },
    profile,
  }
}

export async function signOutAdmin(): Promise<void> {
  await clearAdminSessionCookie()
}

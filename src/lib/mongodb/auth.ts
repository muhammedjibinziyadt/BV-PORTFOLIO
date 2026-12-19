import crypto from 'node:crypto'
import { cookies } from 'next/headers'
import type { AdminRole } from '@/types/database'
import { getMongoEnv, isMongoConfigured } from './env'

export const ADMIN_SESSION_COOKIE = 'bv_admin_session'
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000 // 7 days

export interface SessionTokenPayload {
  uid: string
  email: string
  role: AdminRole
  exp: number
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex')
  const derived = crypto.scryptSync(password, salt, 64).toString('hex')
  return `${salt}:${derived}`
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':')
  if (parts.length !== 2) return false
  const [salt, expectedHex] = parts
  if (!salt || !expectedHex) return false

  try {
    const derived = crypto.scryptSync(password, salt, 64)
    const expected = Buffer.from(expectedHex, 'hex')
    if (derived.length !== expected.length) return false
    return crypto.timingSafeEqual(derived, expected)
  } catch {
    return false
  }
}

function signPayload(encodedPayload: string, secret: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(encodedPayload)
    .digest('base64url')
}

export function createSessionToken(payload: {
  uid: string
  email: string
  role: AdminRole
}): string {
  const { authSecret } = getMongoEnv()
  const fullPayload: SessionTokenPayload = {
    uid: payload.uid,
    email: payload.email,
    role: payload.role,
    exp: Date.now() + SESSION_TTL_MS,
  }
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString(
    'base64url',
  )
  const signature = signPayload(encoded, authSecret)
  return `${encoded}.${signature}`
}

export function verifySessionToken(token: string): SessionTokenPayload | null {
  if (!isMongoConfigured()) return null
  const parts = token.split('.')
  if (parts.length !== 2) return null
  const [encoded, signature] = parts
  if (!encoded || !signature) return null

  try {
    const { authSecret } = getMongoEnv()
    const expectedSig = signPayload(encoded, authSecret)
    const sigBuf = Buffer.from(signature, 'utf8')
    const expectedBuf = Buffer.from(expectedSig, 'utf8')
    if (
      sigBuf.length !== expectedBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expectedBuf)
    ) {
      return null
    }

    const decoded = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8'),
    ) as SessionTokenPayload

    if (
      !decoded ||
      typeof decoded.uid !== 'string' ||
      typeof decoded.email !== 'string' ||
      typeof decoded.exp !== 'number' ||
      decoded.exp <= Date.now()
    ) {
      return null
    }

    return decoded
  } catch {
    return null
  }
}

export async function getAdminSessionCookie(): Promise<SessionTokenPayload | null> {
  try {
    const cookieStore = await cookies()
    const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value
    if (!token) return null
    return verifySessionToken(token)
  } catch {
    return null
  }
}

export async function setAdminSessionCookie(payload: {
  uid: string
  email: string
  role: AdminRole
}): Promise<void> {
  const token = createSessionToken(payload)
  const cookieStore = await cookies()
  cookieStore.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  })
}

export async function clearAdminSessionCookie(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.delete(ADMIN_SESSION_COOKIE)
}

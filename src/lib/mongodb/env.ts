import crypto from 'node:crypto'

export interface MongoEnvConfig {
  uri: string
  dbName: string
  authSecret: string
}

function readMongoUri(): string | undefined {
  const raw = process.env.MONGODB_URI?.trim()
  return raw && raw.length > 0 ? raw : undefined
}

function parseDbNameFromUri(uri: string): string | undefined {
  try {
    const match = uri.match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]+)/i)
    const candidate = match?.[1]?.trim()
    return candidate && candidate.length > 0 ? candidate : undefined
  } catch {
    return undefined
  }
}

export function isMongoConfigured(): boolean {
  const uri = readMongoUri()
  if (!uri) return false
  if (
    uri.includes('<username>') ||
    uri.includes('<password>') ||
    uri.includes('<cluster-url>') ||
    uri.includes('your-mongodb-uri')
  ) {
    return false
  }
  return uri.startsWith('mongodb://') || uri.startsWith('mongodb+srv://')
}

export function getMongoEnv(): MongoEnvConfig {
  const uri = readMongoUri()
  if (!uri || !isMongoConfigured()) {
    throw new Error(
      'MongoDB is not configured. Add MONGODB_URI to .env.local and your Vercel project environment variables.',
    )
  }

  const dbName =
    process.env.MONGODB_DB_NAME?.trim() ||
    parseDbNameFromUri(uri) ||
    'betroverse'

  // Prefer explicit AUTH_SECRET; otherwise derive a stable HMAC key from MONGODB_URI
  // so stateless serverless instances verify session cookies consistently.
  const explicitSecret = process.env.AUTH_SECRET?.trim()
  const authSecret =
    explicitSecret && explicitSecret.length >= 16
      ? explicitSecret
      : crypto
          .createHmac('sha256', 'betroverse-admin-session-v1')
          .update(uri)
          .digest('hex')

  return { uri, dbName, authSecret }
}

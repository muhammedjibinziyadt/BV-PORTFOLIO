import type { Db } from 'mongodb'
import { getGridFSBucket } from './client'

export const ALLOWED_GRIDFS_BUCKETS = new Set(['portfolio-images', 'hero-videos'])

export function isValidGridFSBucket(bucket: string): boolean {
  return ALLOWED_GRIDFS_BUCKETS.has(bucket)
}

export function sanitizeStoragePath(rawPath: string): string | null {
  const cleaned = rawPath
    .split('/')
    .map((seg) => seg.trim())
    .filter(Boolean)

  if (cleaned.length === 0) return null
  for (const seg of cleaned) {
    if (
      seg === '.' ||
      seg === '..' ||
      /[<>:"\\|?*\x00-\x1f]/.test(seg)
    ) {
      return null
    }
  }
  return cleaned.join('/')
}

export function buildGridFSPublicUrl(bucket: string, storagePath: string): string {
  const encodedPath = storagePath
    .split('/')
    .map((s) => encodeURIComponent(s))
    .join('/')
  return `/api/files/${encodeURIComponent(bucket)}/${encodedPath}`
}

export async function saveBufferToGridFS(
  db: Db,
  params: {
    bucket: string
    storagePath: string
    buffer: Buffer
    contentType: string
    metadata?: Record<string, unknown>
  },
): Promise<void> {
  const bucket = getGridFSBucket(db, params.bucket)

  // Remove any stale file at the exact same storagePath before writing
  const existing = await bucket.find({ filename: params.storagePath }).toArray()
  for (const doc of existing) {
    await bucket.delete(doc._id).catch(() => undefined)
  }

  await new Promise<void>((resolve, reject) => {
    const uploadStream = bucket.openUploadStream(params.storagePath, {
      metadata: {
        contentType: params.contentType,
        bucket: params.bucket,
        ...(params.metadata ?? {}),
      },
    })
    uploadStream.on('finish', () => resolve())
    uploadStream.on('error', (err) => reject(err))
    uploadStream.end(params.buffer)
  })
}

export async function deleteGridFSPaths(
  db: Db,
  bucketName: string,
  paths: Array<string | null | undefined>,
): Promise<void> {
  if (!isValidGridFSBucket(bucketName)) return
  const cleanPaths = paths.filter(
    (p): p is string => typeof p === 'string' && p.trim().length > 0,
  )
  if (cleanPaths.length === 0) return

  const bucket = getGridFSBucket(db, bucketName)
  for (const path of cleanPaths) {
    const docs = await bucket.find({ filename: path }).toArray()
    for (const doc of docs) {
      await bucket.delete(doc._id).catch(() => undefined)
    }
  }
}

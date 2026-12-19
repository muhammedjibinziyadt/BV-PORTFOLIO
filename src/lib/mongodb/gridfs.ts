import type { Db, GridFSFile } from 'mongodb'
import { getGridFSBucket } from './client'

export const ALLOWED_GRIDFS_BUCKETS = new Set(['portfolio-images', 'hero-videos'])

interface CachedGridFSMeta {
  doc: GridFSFile
  expiresAt: number
}

const GRIDFS_META_TTL_MS = 10 * 60 * 1000 // 10 minutes
const MAX_GRIDFS_META_CACHE = 500

declare global {
  var __betroverseGridFSMetaCache: Map<string, CachedGridFSMeta> | undefined
}

function getMetaCache(): Map<string, CachedGridFSMeta> {
  if (!globalThis.__betroverseGridFSMetaCache) {
    globalThis.__betroverseGridFSMetaCache = new Map()
  }
  return globalThis.__betroverseGridFSMetaCache
}

export function invalidateGridFSMetaCache(
  bucketName: string,
  storagePath: string,
): void {
  getMetaCache().delete(`${bucketName}:${storagePath}`)
}

export async function findCachedGridFSFile(
  db: Db,
  bucketName: string,
  storagePath: string,
): Promise<{
  bucket: ReturnType<typeof getGridFSBucket>
  fileDoc: GridFSFile | null
}> {
  const bucket = getGridFSBucket(db, bucketName)
  const key = `${bucketName}:${storagePath}`
  const cacheMap = getMetaCache()
  const cached = cacheMap.get(key)

  if (cached && cached.expiresAt > Date.now()) {
    return { bucket, fileDoc: cached.doc }
  }
  if (cached) {
    cacheMap.delete(key)
  }

  const fileDoc = await bucket
    .find({ filename: storagePath })
    .sort({ uploadDate: -1 })
    .limit(1)
    .next()

  if (fileDoc) {
    if (cacheMap.size >= MAX_GRIDFS_META_CACHE) {
      const oldestKey = cacheMap.keys().next().value
      if (oldestKey !== undefined) {
        cacheMap.delete(oldestKey)
      }
    }
    cacheMap.set(key, {
      doc: fileDoc,
      expiresAt: Date.now() + GRIDFS_META_TTL_MS,
    })
  }

  return { bucket, fileDoc }
}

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
  invalidateGridFSMetaCache(params.bucket, params.storagePath)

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
    invalidateGridFSMetaCache(bucketName, path)
    const docs = await bucket.find({ filename: path }).toArray()
    for (const doc of docs) {
      await bucket.delete(doc._id).catch(() => undefined)
    }
  }
}

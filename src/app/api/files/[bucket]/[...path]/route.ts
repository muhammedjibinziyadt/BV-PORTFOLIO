import { Readable } from 'node:stream'
import { NextResponse, type NextRequest } from 'next/server'
import { getGridFSBucket, getMongoDb, isMongoConfigured } from '@/lib/mongodb'
import { isValidGridFSBucket, sanitizeStoragePath } from '@/lib/mongodb/gridfs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

async function findGridFSFile(bucketName: string, rawSegments: string[]) {
  if (!isMongoConfigured() || !isValidGridFSBucket(bucketName)) {
    return null
  }
  const storagePath = sanitizeStoragePath(
    rawSegments.map((s) => decodeURIComponent(s)).join('/'),
  )
  if (!storagePath) return null

  const db = await getMongoDb()
  const bucket = getGridFSBucket(db, bucketName)
  const fileDoc = await bucket
    .find({ filename: storagePath })
    .sort({ uploadDate: -1 })
    .limit(1)
    .next()

  if (!fileDoc) return null
  return { bucket, fileDoc }
}

function getContentType(fileDoc: { metadata?: Record<string, unknown> | null; filename: string }): string {
  const fromMeta = fileDoc.metadata?.contentType
  if (typeof fromMeta === 'string' && fromMeta.trim().length > 0) {
    return fromMeta
  }
  const lower = fileDoc.filename.toLowerCase()
  if (lower.endsWith('.mp4')) return 'video/mp4'
  if (lower.endsWith('.png')) return 'image/png'
  if (lower.endsWith('.webp')) return 'image/webp'
  if (lower.endsWith('.avif')) return 'image/avif'
  if (lower.endsWith('.gif')) return 'image/gif'
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg'
  return 'application/octet-stream'
}

export async function HEAD(
  _req: NextRequest,
  context: { params: Promise<{ bucket: string; path: string[] }> },
) {
  try {
    const { bucket: bucketName, path } = await context.params
    const found = await findGridFSFile(bucketName, path ?? [])
    if (!found) {
      return new NextResponse(null, { status: 404 })
    }
    const contentType = getContentType(found.fileDoc)
    return new NextResponse(null, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(found.fileDoc.length),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  } catch {
    return new NextResponse(null, { status: 500 })
  }
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ bucket: string; path: string[] }> },
) {
  try {
    const { bucket: bucketName, path } = await context.params
    const found = await findGridFSFile(bucketName, path ?? [])
    if (!found) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 })
    }

    const { bucket, fileDoc } = found
    const total = fileDoc.length
    const contentType = getContentType(fileDoc)
    const rangeHeader = req.headers.get('range')

    if (rangeHeader) {
      const match = rangeHeader.match(/bytes=(\d*)-(\d*)/)
      if (!match) {
        return new NextResponse(null, {
          status: 416,
          headers: { 'Content-Range': `bytes */${total}` },
        })
      }

      const start = match[1] ? Number(match[1]) : 0
      const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1

      if (
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        start < 0 ||
        start >= total ||
        end < start
      ) {
        return new NextResponse(null, {
          status: 416,
          headers: { 'Content-Range': `bytes */${total}` },
        })
      }

      // GridFSBucket end option is exclusive
      const downloadStream = bucket.openDownloadStream(fileDoc._id, {
        start,
        end: end + 1,
      })
      const webStream = Readable.toWeb(
        downloadStream,
      ) as unknown as ReadableStream<Uint8Array>

      return new NextResponse(webStream, {
        status: 206,
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(end - start + 1),
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      })
    }

    const downloadStream = bucket.openDownloadStream(fileDoc._id)
    const webStream = Readable.toWeb(
      downloadStream,
    ) as unknown as ReadableStream<Uint8Array>

    return new NextResponse(webStream, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(total),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  } catch {
    return NextResponse.json({ error: 'Failed to stream file' }, { status: 500 })
  }
}

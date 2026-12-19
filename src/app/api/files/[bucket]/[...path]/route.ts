import { Readable } from 'node:stream'
import { NextResponse, type NextRequest } from 'next/server'
import { getGridFSBucket, getMongoDb, isMongoConfigured } from '@/lib/mongodb'
import { isValidGridFSBucket, sanitizeStoragePath } from '@/lib/mongodb/gridfs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

// Cap open-ended Range requests (e.g. `bytes=0-`) so 5 simultaneous Hero MP4s
// receive headers + opening frames immediately without saturating connections.
const MAX_OPEN_RANGE_BYTES = 1536 * 1024 // 1.5 MB per open-ended slice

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

function getContentType(fileDoc: {
  metadata?: Record<string, unknown> | null
  filename: string
}): string {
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

function gridFsStreamToWeb(
  downloadStream: ReturnType<ReturnType<typeof getGridFSBucket>['openDownloadStream']>,
  signal: AbortSignal,
): ReadableStream<Uint8Array> {
  const onAbort = () => {
    try {
      downloadStream.destroy()
    } catch {}
  }
  if (signal.aborted) {
    onAbort()
  } else {
    signal.addEventListener('abort', onAbort, { once: true })
  }

  downloadStream.once('close', () => {
    signal.removeEventListener('abort', onAbort)
  })
  downloadStream.once('end', () => {
    signal.removeEventListener('abort', onAbort)
  })

  const webStream = Readable.toWeb(
    downloadStream,
  ) as unknown as ReadableStream<Uint8Array>

  // Ensure reader cancellation destroys underlying MongoDB GridFS cursor
  const readerStream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const reader = webStream.getReader()
      try {
        while (true) {
          const { done, value } = await reader.read()
          if (done) {
            controller.close()
            break
          }
          controller.enqueue(value)
        }
      } catch (err) {
        if (!signal.aborted) {
          controller.error(err)
        } else {
          try {
            controller.close()
          } catch {}
        }
      } finally {
        reader.releaseLock()
      }
    },
    cancel() {
      onAbort()
    },
  })

  return readerStream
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
        ETag: `"${String(found.fileDoc._id)}"`,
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
    const etag = `"${String(fileDoc._id)}"`

    if (req.headers.get('if-none-match') === etag) {
      return new NextResponse(null, { status: 304, headers: { ETag: etag } })
    }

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
      const hasExplicitEnd = Boolean(match[2])
      const end = hasExplicitEnd
        ? Math.min(Number(match[2]), total - 1)
        : Math.min(start + MAX_OPEN_RANGE_BYTES - 1, total - 1)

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
      const bodyStream = gridFsStreamToWeb(downloadStream, req.signal)

      return new NextResponse(bodyStream, {
        status: 206,
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(end - start + 1),
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Accept-Ranges': 'bytes',
          ETag: etag,
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      })
    }

    const downloadStream = bucket.openDownloadStream(fileDoc._id)
    const bodyStream = gridFsStreamToWeb(downloadStream, req.signal)

    return new NextResponse(bodyStream, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(total),
        'Accept-Ranges': 'bytes',
        ETag: etag,
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    })
  } catch {
    return NextResponse.json({ error: 'Failed to stream file' }, { status: 500 })
  }
}

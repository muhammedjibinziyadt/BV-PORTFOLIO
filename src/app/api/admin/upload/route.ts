import crypto from 'node:crypto'
import { Binary } from 'mongodb'
import { revalidatePath, revalidateTag } from 'next/cache'
import { NextResponse, type NextRequest } from 'next/server'
import { getMongoDb, isMongoConfigured } from '@/lib/mongodb'
import {
  buildGridFSPublicUrl,
  deleteGridFSPaths,
  isValidGridFSBucket,
  sanitizeStoragePath,
  saveBufferToGridFS,
} from '@/lib/mongodb/gridfs'
import { requireAdmin } from '@/lib/services/auth.service'
import { ServiceError } from '@/lib/services/errors'
import { getHeroVideoSettings } from '@/lib/services/heroVideos.service'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MAX_IMAGE_BYTES = 10 * 1024 * 1024 // 10 MB
const ALLOWED_IMAGES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
])
const BLOCKED_EXTENSIONS = new Set([
  'svg',
  'svgz',
  'html',
  'htm',
  'js',
  'mjs',
  'cjs',
  'php',
  'exe',
  'bat',
  'cmd',
  'sh',
])

function validateUploadMeta(params: {
  bucket: string
  fileName: string
  mimeType: string
  totalSize: number
  heroMaxBytes: number
}): void {
  const ext = params.fileName.trim().toLowerCase().split('.').pop() ?? ''
  if (BLOCKED_EXTENSIONS.has(ext)) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      `File extension ".${ext}" is blocked for security reasons.`,
    )
  }

  const isVideoUpload =
    params.bucket === 'hero-videos' &&
    (params.mimeType === 'video/mp4' || ext === 'mp4')

  if (params.bucket === 'portfolio-images' || !isVideoUpload) {
    if (!ALLOWED_IMAGES.has(params.mimeType)) {
      throw new ServiceError(
        'VALIDATION_ERROR',
        `Unsupported image format "${params.mimeType || 'unknown'}". Allowed formats: JPEG, PNG, WebP, AVIF, GIF.`,
      )
    }
    if (params.totalSize <= 0 || params.totalSize > MAX_IMAGE_BYTES) {
      throw new ServiceError(
        'VALIDATION_ERROR',
        'Image file size must be between 1 byte and 10 MB.',
      )
    }
    return
  }

  if (ext !== 'mp4' || params.mimeType !== 'video/mp4') {
    throw new ServiceError(
      'VALIDATION_ERROR',
      'Only browser-compatible MP4 (.mp4) video files are supported.',
    )
  }
  if (params.totalSize <= 0 || params.totalSize > params.heroMaxBytes) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      `Video file size must be under ${Math.round(params.heroMaxBytes / (1024 * 1024))} MB.`,
    )
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!isMongoConfigured()) {
      return NextResponse.json(
        { ok: false, error: 'MongoDB is not configured.' },
        { status: 503 },
      )
    }

    const session = await requireAdmin()
    const db = await getMongoDb()

    const formData = await req.formData()
    const bucket = String(formData.get('bucket') ?? '').trim()
    const rawStoragePath = String(formData.get('storagePath') ?? '').trim()
    const fileName = String(formData.get('fileName') ?? 'upload.bin').trim()
    const mimeType = String(formData.get('mimeType') ?? '').trim()
    const fileHashRaw = formData.get('fileHash')
    const fileHash =
      typeof fileHashRaw === 'string' && /^[a-f0-9]{16,128}$/i.test(fileHashRaw)
        ? fileHashRaw
        : null

    if (!isValidGridFSBucket(bucket)) {
      return NextResponse.json(
        { ok: false, error: 'Invalid target storage bucket.' },
        { status: 400 },
      )
    }

    const storagePath = sanitizeStoragePath(rawStoragePath)
    if (!storagePath) {
      return NextResponse.json(
        { ok: false, error: 'Invalid storage path.' },
        { status: 400 },
      )
    }

    const { maxSizeMb } = await getHeroVideoSettings()
    const heroMaxBytes = Math.min(Math.max(5, maxSizeMb), 50) * 1024 * 1024

    // Chunked vs Single Upload
    const uploadId = formData.get('uploadId')
    const chunkIndexRaw = formData.get('chunkIndex')
    const totalChunksRaw = formData.get('totalChunks')

    if (
      typeof uploadId === 'string' &&
      uploadId.length > 0 &&
      chunkIndexRaw !== null &&
      totalChunksRaw !== null
    ) {
      const chunkIndex = Number(chunkIndexRaw)
      const totalChunks = Number(totalChunksRaw)
      const totalSize = Number(formData.get('totalSize') ?? 0)
      const chunkBlob = formData.get('chunk')

      if (
        !Number.isInteger(chunkIndex) ||
        !Number.isInteger(totalChunks) ||
        chunkIndex < 0 ||
        totalChunks < 1 ||
        chunkIndex >= totalChunks ||
        totalChunks > 64 ||
        !(chunkBlob instanceof Blob)
      ) {
        return NextResponse.json(
          { ok: false, error: 'Invalid upload chunk payload.' },
          { status: 400 },
        )
      }

      validateUploadMeta({
        bucket,
        fileName,
        mimeType,
        totalSize,
        heroMaxBytes,
      })

      const chunkBuf = Buffer.from(await chunkBlob.arrayBuffer())
      if (chunkBuf.length === 0 || chunkBuf.length > 4.2 * 1024 * 1024) {
        return NextResponse.json(
          { ok: false, error: 'Invalid chunk size.' },
          { status: 400 },
        )
      }

      await db.collection('upload_chunks').updateOne(
        { upload_id: uploadId, chunk_index: chunkIndex },
        {
          $set: {
            upload_id: uploadId,
            chunk_index: chunkIndex,
            data: new Binary(chunkBuf),
            expires_at: new Date(Date.now() + 60 * 60 * 1000),
          },
        },
        { upsert: true },
      )

      if (chunkIndex < totalChunks - 1) {
        return NextResponse.json({
          ok: true,
          complete: false,
          chunkIndex,
        })
      }

      // Final chunk: assemble chunks cleanly into GridFS
      const chunks = await db
        .collection('upload_chunks')
        .find({ upload_id: uploadId })
        .sort({ chunk_index: 1 })
        .toArray()

      if (chunks.length !== totalChunks) {
        return NextResponse.json(
          { ok: false, error: 'Missing upload chunks during assembly.' },
          { status: 400 },
        )
      }

      const buffers = chunks.map((c) => {
        const bin = c.data as Binary | Buffer
        return Buffer.isBuffer(bin) ? bin : Buffer.from(bin.buffer)
      })
      const fullBuffer = Buffer.concat(buffers)
      await db.collection('upload_chunks').deleteMany({ upload_id: uploadId })

      validateUploadMeta({
        bucket,
        fileName,
        mimeType,
        totalSize: fullBuffer.length,
        heroMaxBytes,
      })

      const resolvedHash =
        fileHash ??
        crypto.createHash('sha256').update(fullBuffer).digest('hex')

      await saveBufferToGridFS(db, {
        bucket,
        storagePath,
        buffer: fullBuffer,
        contentType: mimeType || 'application/octet-stream',
        metadata: {
          originalName: fileName,
          fileHash: resolvedHash,
          uploadedBy: session.user.id,
        },
      })

      return NextResponse.json({
        ok: true,
        complete: true,
        data: {
          storagePath,
          publicUrl: buildGridFSPublicUrl(bucket, storagePath),
          mimeType: mimeType || 'application/octet-stream',
          fileSize: fullBuffer.length,
          fileHash: resolvedHash,
        },
      })
    }

    // Standard single-request upload
    const fileBlob = formData.get('file')
    if (!(fileBlob instanceof Blob)) {
      return NextResponse.json(
        { ok: false, error: 'Missing file field in multipart payload.' },
        { status: 400 },
      )
    }

    const buffer = Buffer.from(await fileBlob.arrayBuffer())
    const resolvedMime =
      mimeType || (fileBlob.type ? fileBlob.type : 'application/octet-stream')
    const resolvedName =
      fileName !== 'upload.bin'
        ? fileName
        : fileBlob instanceof File
          ? fileBlob.name
          : 'upload.bin'

    validateUploadMeta({
      bucket,
      fileName: resolvedName,
      mimeType: resolvedMime,
      totalSize: buffer.length,
      heroMaxBytes,
    })

    const resolvedHash =
      fileHash ?? crypto.createHash('sha256').update(buffer).digest('hex')

    await saveBufferToGridFS(db, {
      bucket,
      storagePath,
      buffer,
      contentType: resolvedMime,
      metadata: {
        originalName: resolvedName,
        fileHash: resolvedHash,
        uploadedBy: session.user.id,
      },
    })

    return NextResponse.json({
      ok: true,
      complete: true,
      data: {
        storagePath,
        publicUrl: buildGridFSPublicUrl(bucket, storagePath),
        mimeType: resolvedMime,
        fileSize: buffer.length,
        fileHash: resolvedHash,
      },
    })
  } catch (err) {
    if (err instanceof ServiceError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.statusCode },
      )
    }
    return NextResponse.json(
      { ok: false, error: 'Failed to upload asset to MongoDB GridFS.' },
      { status: 500 },
    )
  }
}

export async function DELETE(req: NextRequest) {
  try {
    if (!isMongoConfigured()) {
      return NextResponse.json({ ok: true })
    }
    await requireAdmin()
    const bucket = req.nextUrl.searchParams.get('bucket') ?? ''
    const pathParam = req.nextUrl.searchParams.get('path') ?? ''
    const storagePath = sanitizeStoragePath(pathParam)
    if (!isValidGridFSBucket(bucket) || !storagePath) {
      return NextResponse.json(
        { ok: false, error: 'Invalid bucket or storage path.' },
        { status: 400 },
      )
    }
    const db = await getMongoDb()
    await deleteGridFSPaths(db, bucket, [storagePath])
    revalidateTag('betroverse-admin', 'max')
    revalidateTag('betroverse-public', 'max')
    revalidatePath('/', 'layout')
    revalidatePath('/admin', 'layout')
    return NextResponse.json({ ok: true })
  } catch (err) {
    if (err instanceof ServiceError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.statusCode },
      )
    }
    return NextResponse.json(
      { ok: false, error: 'Failed to delete asset from GridFS.' },
      { status: 500 },
    )
  }
}

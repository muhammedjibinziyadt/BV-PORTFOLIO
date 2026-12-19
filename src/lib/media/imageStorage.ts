import { ServiceError } from '@/lib/services/errors'

export const PORTFOLIO_IMAGES_BUCKET = 'portfolio-images'
export const MAX_IMAGE_FILE_SIZE_BYTES = 10 * 1024 * 1024 // 10 MB

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
] as const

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

const CHUNK_SIZE_BYTES = 2 * 1024 * 1024 // 2 MB chunks (safe under Vercel 4.5 MB limit)

export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number]

export interface UploadedImageResult {
  storagePath: string
  publicUrl: string
  mimeType: string
  fileSize: number
}

export interface ImageDeliveryOptions {
  width?: number
  height?: number
  quality?: number
  resize?: 'cover' | 'contain' | 'fill'
  format?: 'origin' | 'webp' | 'avif'
  useSupabaseTransform?: boolean
}

export function validateImageFile(file: File): void {
  if (file.type.startsWith('video/')) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      'Image uploader only accepts JPEG, PNG, WebP, AVIF, or GIF files. Use Hero Video Manager for MP4 videos or Videos for Instagram/YouTube links.',
    )
  }

  const ext = file.name.trim().toLowerCase().split('.').pop() ?? ''
  if (BLOCKED_EXTENSIONS.has(ext)) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      `File extension ".${ext}" is blocked for security reasons. Upload JPEG, PNG, WebP, AVIF, or GIF raster images.`,
    )
  }

  if (
    !ALLOWED_IMAGE_MIME_TYPES.includes(
      file.type as AllowedImageMimeType,
    )
  ) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      `Unsupported image format "${file.type || 'unknown'}". Allowed formats: JPEG, PNG, WebP, AVIF, GIF.`,
    )
  }

  if (file.size <= 0 || file.size > MAX_IMAGE_FILE_SIZE_BYTES) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      `Image file size must be between 1 byte and ${MAX_IMAGE_FILE_SIZE_BYTES / (1024 * 1024)} MB.`,
    )
  }
}

export function sanitizeImageFileName(fileName: string): string {
  const parts = fileName.trim().toLowerCase().split('.')
  const ext = parts.length > 1 ? parts.pop() : 'webp'
  const base = parts
    .join('-')
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')

  const safeBase = base || 'asset'
  const safeExt = (ext || 'webp').replace(/[^a-z0-9]/g, '') || 'webp'
  return `${safeBase}.${safeExt}`
}

export function buildProjectImagePath(
  projectId: string,
  fileName: string,
): string {
  const uniquePrefix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  return `projects/${projectId}/${uniquePrefix}-${sanitizeImageFileName(fileName)}`
}

async function sendFormDataXhr(
  url: string,
  formData: FormData,
  onUploadFraction?: (fraction: number) => void,
): Promise<{
  ok: boolean
  complete?: boolean
  data?: {
    storagePath: string
    publicUrl: string
    mimeType: string
    fileSize: number
    fileHash?: string
  }
  error?: string
}> {
  if (typeof XMLHttpRequest === 'undefined') {
    const res = await fetch(url, { method: 'POST', body: formData })
    const json = await res.json()
    if (!res.ok || !json.ok) {
      throw new ServiceError('STORAGE_ERROR', json.error || `Upload failed (${res.status})`)
    }
    onUploadFraction?.(1)
    return json
  }

  return await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', url, true)
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable && ev.total > 0) {
        onUploadFraction?.(Math.min(1, ev.loaded / ev.total))
      }
    }
    xhr.onload = () => {
      let parsed: Record<string, unknown> = {}
      try {
        parsed = JSON.parse(xhr.responseText || '{}') as Record<string, unknown>
      } catch {
        // fallback below
      }
      if (xhr.status >= 200 && xhr.status < 300 && parsed.ok) {
        resolve(
          parsed as {
            ok: boolean
            complete?: boolean
            data?: {
              storagePath: string
              publicUrl: string
              mimeType: string
              fileSize: number
              fileHash?: string
            }
          },
        )
      } else {
        reject(
          new ServiceError(
            'STORAGE_ERROR',
            typeof parsed.error === 'string'
              ? parsed.error
              : `Upload failed with status ${xhr.status}`,
          ),
        )
      }
    }
    xhr.onerror = () => {
      reject(new ServiceError('STORAGE_ERROR', 'Network error uploading file to MongoDB GridFS.'))
    }
    xhr.send(formData)
  })
}

export async function uploadBlobToGridFS(params: {
  bucket: string
  storagePath: string
  file: Blob
  fileName: string
  mimeType: string
  fileHash?: string
  onProgress?: (percent: number, stage: string) => void
  stageLabel?: string
}): Promise<{
  storagePath: string
  publicUrl: string
  mimeType: string
  fileSize: number
  fileHash: string
}> {
  const totalSize = params.file.size
  const label = params.stageLabel ?? 'Uploading to MongoDB GridFS'

  if (totalSize <= 2.5 * 1024 * 1024) {
    const fd = new FormData()
    fd.append('bucket', params.bucket)
    fd.append('storagePath', params.storagePath)
    fd.append('fileName', params.fileName)
    fd.append('mimeType', params.mimeType)
    if (params.fileHash) fd.append('fileHash', params.fileHash)
    fd.append('file', params.file, params.fileName)

    const result = await sendFormDataXhr('/api/admin/upload', fd, (frac) => {
      const pct = Math.min(85, 10 + Math.round(frac * 75))
      params.onProgress?.(pct, label)
    })

    if (!result.data) {
      throw new ServiceError('STORAGE_ERROR', 'Upload succeeded without file metadata.')
    }
    return {
      storagePath: result.data.storagePath,
      publicUrl: result.data.publicUrl,
      mimeType: result.data.mimeType,
      fileSize: result.data.fileSize,
      fileHash: result.data.fileHash ?? params.fileHash ?? '',
    }
  }

  const uploadId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  const totalChunks = Math.ceil(totalSize / CHUNK_SIZE_BYTES)
  let finalData:
    | {
        storagePath: string
        publicUrl: string
        mimeType: string
        fileSize: number
        fileHash?: string
      }
    | undefined

  for (let index = 0; index < totalChunks; index += 1) {
    const start = index * CHUNK_SIZE_BYTES
    const end = Math.min(totalSize, start + CHUNK_SIZE_BYTES)
    const slice = params.file.slice(start, end, params.mimeType)

    const fd = new FormData()
    fd.append('bucket', params.bucket)
    fd.append('storagePath', params.storagePath)
    fd.append('fileName', params.fileName)
    fd.append('mimeType', params.mimeType)
    fd.append('uploadId', uploadId)
    fd.append('chunkIndex', String(index))
    fd.append('totalChunks', String(totalChunks))
    fd.append('totalSize', String(totalSize))
    if (params.fileHash) fd.append('fileHash', params.fileHash)
    fd.append('chunk', slice, params.fileName)

    const res = await sendFormDataXhr('/api/admin/upload', fd, (frac) => {
      const overall = (index + frac) / totalChunks
      const pct = Math.min(85, 10 + Math.round(overall * 75))
      params.onProgress?.(pct, `${label} (${index + 1}/${totalChunks})`)
    })
    if (res.data) {
      finalData = res.data
    }
  }

  if (!finalData) {
    throw new ServiceError('STORAGE_ERROR', 'Chunked upload did not finalize properly.')
  }

  return {
    storagePath: finalData.storagePath,
    publicUrl: finalData.publicUrl,
    mimeType: finalData.mimeType,
    fileSize: finalData.fileSize,
    fileHash: finalData.fileHash ?? params.fileHash ?? '',
  }
}

export async function uploadProjectImageToStorage(
  projectId: string,
  file: File,
  onProgress?: (percent: number, stage: string) => void,
): Promise<UploadedImageResult> {
  validateImageFile(file)
  const storagePath = buildProjectImagePath(projectId, file.name)
  const uploaded = await uploadBlobToGridFS({
    bucket: PORTFOLIO_IMAGES_BUCKET,
    storagePath,
    file,
    fileName: file.name,
    mimeType: file.type,
    onProgress,
    stageLabel: 'Uploading image to MongoDB GridFS',
  })

  return {
    storagePath: uploaded.storagePath,
    publicUrl: uploaded.publicUrl,
    mimeType: uploaded.mimeType,
    fileSize: uploaded.fileSize,
  }
}

export async function deleteProjectImageFromApi(
  storagePath: string,
): Promise<void> {
  if (!storagePath.trim()) return
  await fetch(
    `/api/admin/upload?bucket=${encodeURIComponent(PORTFOLIO_IMAGES_BUCKET)}&path=${encodeURIComponent(storagePath)}`,
    { method: 'DELETE' },
  ).catch(() => undefined)
}

/**
 * Preserved delivery helper for ResponsiveImage; returns public/GridFS URLs unchanged.
 */
export function getOptimizedImageUrl(
  publicUrl: string,
  _options: ImageDeliveryOptions = {},
): string {
  return publicUrl
}

export function getResponsiveImageSrcSet(
  _publicUrl: string,
  _widths: number[] = [480, 800, 1200, 1600],
  _options: Omit<ImageDeliveryOptions, 'width'> = {},
): string | undefined {
  return undefined
}

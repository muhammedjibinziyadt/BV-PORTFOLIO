import { ServiceError } from '@/lib/services/errors'
import {
  ALLOWED_IMAGE_MIME_TYPES,
  type AllowedImageMimeType,
  MAX_IMAGE_FILE_SIZE_BYTES,
  sanitizeImageFileName,
  uploadBlobToGridFS,
} from './imageStorage'

export const HERO_VIDEOS_BUCKET = 'hero-videos'
export const DEFAULT_HERO_MAX_VIDEO_MB = 25
export const HARD_CAP_HERO_MAX_VIDEO_MB = 50

export const ALLOWED_HERO_VIDEO_MIME_TYPES = ['video/mp4'] as const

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

export interface UploadedHeroVideoResult {
  storagePath: string
  publicUrl: string
  mimeType: 'video/mp4'
  fileSize: number
  fileHash: string
}

export interface UploadedHeroThumbnailResult {
  storagePath: string
  publicUrl: string
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return 'Unknown'
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function validateHeroVideoFile(
  file: File,
  maxSizeMb: number = DEFAULT_HERO_MAX_VIDEO_MB,
): void {
  const effectiveMaxMb = Math.min(
    Math.max(5, maxSizeMb),
    HARD_CAP_HERO_MAX_VIDEO_MB,
  )
  const maxBytes = effectiveMaxMb * 1024 * 1024
  const ext = file.name.trim().toLowerCase().split('.').pop() ?? ''

  if (BLOCKED_EXTENSIONS.has(ext)) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      `File extension ".${ext}" is blocked for security reasons. Upload a compressed MP4 (H.264) video.`,
    )
  }

  const isMp4Mime =
    file.type === 'video/mp4' || (file.type === '' && ext === 'mp4')
  if (!isMp4Mime || ext !== 'mp4') {
    throw new ServiceError(
      'VALIDATION_ERROR',
      `Unsupported video format "${file.type || ext || 'unknown'}". Upload a browser-compatible MP4 (.mp4) video.`,
    )
  }

  if (file.size <= 0 || file.size > maxBytes) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      `Video size must be between 1 byte and ${effectiveMaxMb} MB (selected: ${formatFileSize(file.size)}). Compress the video first for fast mobile & desktop playback.`,
    )
  }
}

export function validateHeroThumbnailFile(file: File): void {
  const ext = file.name.trim().toLowerCase().split('.').pop() ?? ''
  if (BLOCKED_EXTENSIONS.has(ext)) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      `File extension ".${ext}" is blocked for security reasons.`,
    )
  }

  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as AllowedImageMimeType)) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      `Unsupported thumbnail format "${file.type || 'unknown'}". Upload JPEG, PNG, WebP, or AVIF.`,
    )
  }

  if (file.size <= 0 || file.size > MAX_IMAGE_FILE_SIZE_BYTES) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      `Thumbnail size must be under ${MAX_IMAGE_FILE_SIZE_BYTES / (1024 * 1024)} MB.`,
    )
  }
}

export async function computeFileSha256(file: File): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buffer = await file.arrayBuffer()
    const digest = await crypto.subtle.digest('SHA-256', buffer)
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('')
  }
  return `${file.size}-${sanitizeImageFileName(file.name)}`
}

export function sanitizeMp4FileName(fileName: string): string {
  const base = fileName
    .trim()
    .toLowerCase()
    .replace(/\.mp4$/i, '')
    .replace(/[^a-z0-9-_]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  return `${base || 'hero-video'}.mp4`
}

/**
 * Generates a lightweight JPEG poster thumbnail from frame ~0.4s of an uploaded MP4
 * in the browser when the admin does not upload a separate thumbnail image.
 */
export async function extractVideoPosterBlob(file: File): Promise<Blob | null> {
  if (typeof document === 'undefined' || typeof URL === 'undefined') return null
  const objectUrl = URL.createObjectURL(file)
  const video = document.createElement('video')
  video.preload = 'metadata'
  video.muted = true
  video.playsInline = true
  video.src = objectUrl

  try {
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(
        () => reject(new Error('Video frame extraction timed out')),
        6000,
      )
      video.onloadeddata = () => {
        window.clearTimeout(timer)
        resolve()
      }
      video.onerror = () => {
        window.clearTimeout(timer)
        reject(new Error('Video metadata load failed'))
      }
    })

    const targetTime =
      Number.isFinite(video.duration) && video.duration > 0.6 ? 0.4 : 0
    if (targetTime > 0) {
      await new Promise<void>((resolve) => {
        video.onseeked = () => resolve()
        video.currentTime = targetTime
      })
    }

    const width = video.videoWidth || 720
    const height = video.videoHeight || 1280
    const maxW = 720
    const scale = width > maxW ? maxW / width : 1
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

    return await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.84),
    )
  } catch {
    return null
  } finally {
    URL.revokeObjectURL(objectUrl)
    video.removeAttribute('src')
  }
}

export async function uploadHeroVideoFileToStorage(
  file: File,
  options: {
    maxSizeMb: number
    fileHash?: string
    onProgress?: (percent: number, stage: string) => void
  },
): Promise<UploadedHeroVideoResult> {
  validateHeroVideoFile(file, options.maxSizeMb)
  options.onProgress?.(5, 'Checking file fingerprint')
  const fileHash = options.fileHash ?? (await computeFileSha256(file))
  const uniquePrefix = `${Date.now()}-${fileHash.slice(0, 8)}`
  const storagePath = `videos/${uniquePrefix}-${sanitizeMp4FileName(file.name)}`

  const uploaded = await uploadBlobToGridFS({
    bucket: HERO_VIDEOS_BUCKET,
    storagePath,
    file,
    fileName: file.name,
    mimeType: 'video/mp4',
    fileHash,
    onProgress: options.onProgress,
    stageLabel: 'Uploading MP4 to MongoDB GridFS',
  })

  return {
    storagePath: uploaded.storagePath,
    publicUrl: uploaded.publicUrl,
    mimeType: 'video/mp4',
    fileSize: uploaded.fileSize,
    fileHash: uploaded.fileHash || fileHash,
  }
}

export async function uploadHeroThumbnailToStorage(
  file: File,
): Promise<UploadedHeroThumbnailResult> {
  validateHeroThumbnailFile(file)
  const uniquePrefix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
  const storagePath = `thumbnails/${uniquePrefix}-${sanitizeImageFileName(file.name)}`

  const uploaded = await uploadBlobToGridFS({
    bucket: HERO_VIDEOS_BUCKET,
    storagePath,
    file,
    fileName: file.name,
    mimeType: file.type,
    stageLabel: 'Uploading thumbnail to MongoDB GridFS',
  })

  return {
    storagePath: uploaded.storagePath,
    publicUrl: uploaded.publicUrl,
  }
}

export async function deleteHeroStoragePathsViaApi(
  paths: Array<string | null | undefined>,
): Promise<void> {
  const cleanPaths = paths.filter(
    (p): p is string => typeof p === 'string' && p.trim().length > 0,
  )
  await Promise.all(
    cleanPaths.map((p) =>
      fetch(
        `/api/admin/upload?bucket=${encodeURIComponent(HERO_VIDEOS_BUCKET)}&path=${encodeURIComponent(p)}`,
        { method: 'DELETE' },
      ).catch(() => undefined),
    ),
  )
}

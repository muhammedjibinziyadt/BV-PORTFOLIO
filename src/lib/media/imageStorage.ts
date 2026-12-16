import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'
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
      'Video uploads to Storage are disabled. Add external video URLs (Instagram, YouTube, or Vimeo) instead.',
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

export async function uploadProjectImageToStorage(
  supabase: SupabaseClient<Database>,
  projectId: string,
  file: File,
): Promise<UploadedImageResult> {
  validateImageFile(file)

  const storagePath = buildProjectImagePath(projectId, file.name)
  const { error: uploadError } = await supabase.storage
    .from(PORTFOLIO_IMAGES_BUCKET)
    .upload(storagePath, file, {
      contentType: file.type,
      cacheControl: '31536000',
      upsert: false,
    })

  if (uploadError) {
    throw new ServiceError(
      'STORAGE_ERROR',
      `Failed to upload image to storage: ${uploadError.message}`,
      uploadError,
    )
  }

  const { data } = supabase.storage
    .from(PORTFOLIO_IMAGES_BUCKET)
    .getPublicUrl(storagePath)

  return {
    storagePath,
    publicUrl: data.publicUrl,
    mimeType: file.type,
    fileSize: file.size,
  }
}

export async function deleteProjectImageFromStorage(
  supabase: SupabaseClient<Database>,
  storagePath: string,
): Promise<void> {
  if (!storagePath.trim()) return

  const { error } = await supabase.storage
    .from(PORTFOLIO_IMAGES_BUCKET)
    .remove([storagePath])

  if (error) {
    throw new ServiceError(
      'STORAGE_ERROR',
      `Failed to delete image from storage: ${error.message}`,
      error,
    )
  }
}

/**
 * Generates an optimized delivery URL for Supabase Storage images when transforms are enabled,
 * safely falling back to the original public URL for non-Supabase or SVG assets.
 */
export function getOptimizedImageUrl(
  publicUrl: string,
  options: ImageDeliveryOptions = {},
): string {
  if (!publicUrl || !options.useSupabaseTransform) {
    return publicUrl
  }

  const isSvg = publicUrl.toLowerCase().includes('.svg')
  if (isSvg) return publicUrl

  const marker = '/storage/v1/object/public/'
  if (!publicUrl.includes(marker)) {
    return publicUrl
  }

  const transformedBase = publicUrl.replace(
    marker,
    '/storage/v1/render/image/public/',
  )
  const params = new URLSearchParams()
  if (options.width) params.set('width', String(options.width))
  if (options.height) params.set('height', String(options.height))
  if (options.quality) params.set('quality', String(options.quality))
  if (options.resize) params.set('resize', options.resize)

  const qs = params.toString()
  return qs ? `${transformedBase}?${qs}` : publicUrl
}

export function getResponsiveImageSrcSet(
  publicUrl: string,
  widths: number[] = [480, 800, 1200, 1600],
  options: Omit<ImageDeliveryOptions, 'width'> = {},
): string | undefined {
  if (!options.useSupabaseTransform) return undefined
  if (!publicUrl || !publicUrl.includes('/storage/v1/object/public/')) {
    return undefined
  }
  if (publicUrl.toLowerCase().includes('.svg')) return undefined

  return widths
    .map(
      (w) =>
        `${getOptimizedImageUrl(publicUrl, { ...options, width: w })} ${w}w`,
    )
    .join(', ')
}

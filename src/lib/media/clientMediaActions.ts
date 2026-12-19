'use client'

import type { MediaRole, ProjectMedia } from '@/types/database'
import { unwrapAction } from '@/lib/server/actionClient'
import {
  adminAddImageMediaFn,
  adminReplaceImageMediaFn,
} from '@/lib/server/admin.functions'
import {
  deleteProjectImageFromApi,
  uploadProjectImageToStorage,
} from './imageStorage'

export async function uploadAndAttachProjectImage(params: {
  projectId: string
  clientId?: string | null
  file: File
  mediaRole?: MediaRole
  title?: string | null
  description?: string | null
  categoryId?: string | null
  showInPortfolio?: boolean
  showInClientShowcase?: boolean
  status?: 'draft' | 'published'
  altText?: string | null
  caption?: string | null
  width?: number | null
  height?: number | null
  displayOrder?: number
  onProgress?: (percent: number, stage: string) => void
}): Promise<ProjectMedia> {
  params.onProgress?.(15, 'Validating & uploading to MongoDB GridFS')
  const uploaded = await uploadProjectImageToStorage(
    params.projectId,
    params.file,
    params.onProgress,
  )

  params.onProgress?.(85, 'Saving media metadata to MongoDB')
  try {
    const created = await unwrapAction(
      adminAddImageMediaFn({
        data: {
          project_id: params.projectId,
          client_id: params.clientId ?? null,
          media_role: params.mediaRole ?? 'gallery',
          media_url: uploaded.publicUrl,
          thumbnail_url: uploaded.publicUrl,
          title: params.title ?? null,
          description: params.description ?? null,
          category_id: params.categoryId ?? null,
          show_in_portfolio: params.showInPortfolio ?? true,
          show_in_client_showcase: params.showInClientShowcase ?? true,
          status: params.status ?? 'published',
          storage_path: uploaded.storagePath,
          mime_type: uploaded.mimeType,
          file_size: uploaded.fileSize,
          width: params.width ?? null,
          height: params.height ?? null,
          alt_text: params.altText ?? null,
          caption: params.caption ?? null,
          display_order: params.displayOrder ?? 0,
        },
      }),
    )
    params.onProgress?.(100, 'Complete')
    return created
  } catch (err) {
    await deleteProjectImageFromApi(uploaded.storagePath)
    throw err
  }
}

export async function replaceProjectImageMedia(params: {
  mediaId: string
  projectId?: string
  file: File
  onProgress?: (percent: number, stage: string) => void
}): Promise<ProjectMedia> {
  params.onProgress?.(20, 'Uploading replacement image to MongoDB GridFS')
  const uploaded = await uploadProjectImageToStorage(
    params.projectId || params.mediaId,
    params.file,
    params.onProgress,
  )

  params.onProgress?.(85, 'Updating media record')
  try {
    const updated = await unwrapAction(
      adminReplaceImageMediaFn({
        data: {
          mediaId: params.mediaId,
          publicUrl: uploaded.publicUrl,
          storagePath: uploaded.storagePath,
          mimeType: uploaded.mimeType,
          fileSize: uploaded.fileSize,
        },
      }),
    )
    params.onProgress?.(100, 'Replaced')
    return updated
  } catch (err) {
    await deleteProjectImageFromApi(uploaded.storagePath)
    throw err
  }
}

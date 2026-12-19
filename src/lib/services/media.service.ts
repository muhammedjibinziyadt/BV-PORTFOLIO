import crypto from 'node:crypto'
import type { Category, Client, Json, Project, ProjectMedia } from '@/types/database'
import { PORTFOLIO_IMAGES_BUCKET } from '@/lib/media/imageStorage'
import { parseVideoEmbedUrl, sanitizeTextMetadata } from '@/lib/media/videoEmbed'
import { reorderIdsSchema } from '@/lib/schemas/category'
import { uuidSchema } from '@/lib/schemas/url'
import {
  createImageMediaSchema,
  createVideoMediaSchema,
  updateMediaSchema,
  type CreateImageMediaInput,
  type CreateVideoMediaInput,
  type UpdateMediaInput,
} from '@/lib/schemas/media'
import { getMongoDb } from '@/lib/mongodb'
import { deleteGridFSPaths } from '@/lib/mongodb/gridfs'
import { requireAdmin } from './auth.service'
import { mapMongoError, ServiceError } from './errors'

export type ProjectMediaWithProject = ProjectMedia & {
  project: { id: string; title: string; slug: string; status?: string } | null
  category?: Category | null
  client?: {
    id: string
    name: string
    slug: string
    logo_url: string | null
  } | null
}

export async function listProjectMedia(
  projectId: string,
): Promise<ProjectMedia[]> {
  if (!uuidSchema.safeParse(projectId).success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid project ID.')
  }

  try {
    const db = await getMongoDb()
    return await db
      .collection<ProjectMedia>('project_media')
      .find({ project_id: projectId }, { projection: { _id: 0 } })
      .sort({ display_order: 1, created_at: 1 })
      .toArray()
  } catch (err) {
    throw mapMongoError(err, 'Failed to load project media')
  }
}

export async function listAllMediaLibrary(): Promise<ProjectMediaWithProject[]> {
  await requireAdmin()
  try {
    const db = await getMongoDb()
    const [mediaRows, projectRows, categoryRows, clientRows] = await Promise.all([
      db
        .collection<ProjectMedia>('project_media')
        .find({}, { projection: { _id: 0 } })
        .sort({ display_order: 1, created_at: -1 })
        .toArray(),
      db
        .collection<Project>('projects')
        .find(
          {},
          { projection: { _id: 0, id: 1, title: 1, slug: 1, status: 1, client_id: 1 } },
        )
        .toArray(),
      db
        .collection<Category>('categories')
        .find({}, { projection: { _id: 0 } })
        .toArray(),
      db
        .collection<Client>('clients')
        .find({}, { projection: { _id: 0, id: 1, name: 1, slug: 1, logo_url: 1 } })
        .toArray(),
    ])

    const projectMap = new Map(projectRows.map((p) => [p.id, p]))
    const categoryMap = new Map(categoryRows.map((c) => [c.id, c]))
    const clientMap = new Map(clientRows.map((c) => [c.id, c]))

    return mediaRows.map((media) => {
      const p = projectMap.get(media.project_id) ?? null
      const resolvedClientId = media.client_id ?? p?.client_id ?? null
      return {
        ...media,
        client_id: resolvedClientId,
        project: p
          ? { id: p.id, title: p.title, slug: p.slug, status: p.status }
          : null,
        category: media.category_id ? categoryMap.get(media.category_id) ?? null : null,
        client: resolvedClientId ? clientMap.get(resolvedClientId) ?? null : null,
      }
    })
  } catch (err) {
    throw mapMongoError(err, 'Failed to load media library')
  }
}

export async function listVideoMediaLibrary(): Promise<
  ProjectMediaWithProject[]
> {
  const all = await listAllMediaLibrary()
  return all.filter((m) => m.media_type === 'video')
}

export async function listPublishedGlobalShowcaseMedia(
  limit = 120,
): Promise<ProjectMediaWithProject[]> {
  try {
    const db = await getMongoDb()
    const [mediaRows, projectRows, categoryRows, clientRows] = await Promise.all([
      db
        .collection<ProjectMedia>('project_media')
        .find(
          {
            status: 'published',
            $or: [
              { show_in_portfolio: true },
              { show_in_client_showcase: true },
            ],
          },
          { projection: { _id: 0 } },
        )
        .sort({ featured: -1, display_order: 1, created_at: -1 })
        .limit(Math.min(Math.max(1, limit), 300))
        .toArray(),
      db
        .collection<Project>('projects')
        .find(
          { status: 'published' },
          {
            projection: {
              _id: 0,
              id: 1,
              title: 1,
              slug: 1,
              status: 1,
              client_id: 1,
            },
          },
        )
        .toArray(),
      db
        .collection<Category>('categories')
        .find({}, { projection: { _id: 0 } })
        .toArray(),
      db
        .collection<Client>('clients')
        .find(
          {},
          { projection: { _id: 0, id: 1, name: 1, slug: 1, logo_url: 1 } },
        )
        .toArray(),
    ])

    const projectMap = new Map(projectRows.map((p) => [p.id, p]))
    const categoryMap = new Map(categoryRows.map((c) => [c.id, c]))
    const clientMap = new Map(clientRows.map((c) => [c.id, c]))

    return mediaRows
      .filter((m) => projectMap.has(m.project_id) || Boolean(m.client_id))
      .map((media) => {
        const p = projectMap.get(media.project_id) ?? null
        const resolvedClientId = media.client_id ?? p?.client_id ?? null
        return {
          ...media,
          client_id: resolvedClientId,
          project: p
            ? { id: p.id, title: p.title, slug: p.slug, status: p.status }
            : null,
          category: media.category_id ? categoryMap.get(media.category_id) ?? null : null,
          client: resolvedClientId ? clientMap.get(resolvedClientId) ?? null : null,
        }
      })
  } catch {
    return []
  }
}

export async function listPublishedShowcaseVideos(
  limit = 15,
): Promise<ProjectMediaWithProject[]> {
  try {
    const db = await getMongoDb()
    const [mediaRows, projectRows, categoryRows, clientRows] = await Promise.all([
      db
        .collection<ProjectMedia>('project_media')
        .find(
          {
            media_type: 'video',
            status: 'published',
            show_in_portfolio: true,
          },
          { projection: { _id: 0 } },
        )
        .sort({ featured: -1, display_order: 1, created_at: -1 })
        .toArray(),
      db
        .collection<Project>('projects')
        .find(
          { status: 'published' },
          {
            projection: {
              _id: 0,
              id: 1,
              title: 1,
              slug: 1,
              status: 1,
              client_id: 1,
            },
          },
        )
        .toArray(),
      db
        .collection<Category>('categories')
        .find({}, { projection: { _id: 0 } })
        .toArray(),
      db
        .collection<Client>('clients')
        .find(
          {},
          { projection: { _id: 0, id: 1, name: 1, slug: 1, logo_url: 1 } },
        )
        .toArray(),
    ])

    const projectMap = new Map(projectRows.map((p) => [p.id, p]))
    const categoryMap = new Map(categoryRows.map((c) => [c.id, c]))
    const clientMap = new Map(clientRows.map((c) => [c.id, c]))

    return mediaRows
      .filter((m) => projectMap.has(m.project_id))
      .slice(0, limit)
      .map((media) => {
        const p = projectMap.get(media.project_id) ?? null
        const resolvedClientId = media.client_id ?? p?.client_id ?? null
        return {
          ...media,
          client_id: resolvedClientId,
          project: p
            ? { id: p.id, title: p.title, slug: p.slug, status: p.status }
            : null,
          category: media.category_id ? categoryMap.get(media.category_id) ?? null : null,
          client: resolvedClientId ? clientMap.get(resolvedClientId) ?? null : null,
        }
      })
  } catch {
    return []
  }
}

export async function addProjectImageMedia(
  input: CreateImageMediaInput,
): Promise<ProjectMedia> {
  await requireAdmin()

  const parsed = createImageMediaSchema.safeParse(input)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid image media payload.',
      parsed.error.issues,
    )
  }

  const d = parsed.data
  const doc: ProjectMedia = {
    id: crypto.randomUUID(),
    project_id: d.project_id,
    client_id: d.client_id ?? null,
    media_type: 'image',
    media_role: d.media_role,
    media_url: d.media_url,
    original_url: null,
    embed_url: null,
    thumbnail_url: d.thumbnail_url ?? d.media_url,
    embed_provider: null,
    title: sanitizeTextMetadata(d.title),
    description: sanitizeTextMetadata(d.description),
    category_id: d.category_id ?? null,
    show_in_portfolio: d.show_in_portfolio,
    show_in_client_showcase: d.show_in_client_showcase,
    show_in_featured_works: false,
    featured: false,
    status: d.status,
    display_order: d.display_order,
    verified_views: null,
    verified_likes: null,
    verified_comments: null,
    followers_gained: null,
    metrics_measured_at: null,
    metrics_verified_by: null,
    storage_path: d.storage_path ?? null,
    mime_type: d.mime_type ?? null,
    file_size: d.file_size ?? null,
    width: d.width ?? null,
    height: d.height ?? null,
    alt_text: sanitizeTextMetadata(d.alt_text),
    caption: sanitizeTextMetadata(d.caption),
    embed_id: null,
    metadata: (d.metadata ?? {}) as Json,
    created_at: new Date().toISOString(),
  }

  try {
    const db = await getMongoDb()
    await db.collection<ProjectMedia>('project_media').insertOne({ ...doc })
    return doc
  } catch (err) {
    throw mapMongoError(err, 'Failed to attach image to project')
  }
}

export async function replaceProjectImageMediaRecord(params: {
  mediaId: string
  publicUrl: string
  storagePath: string
  mimeType: string
  fileSize: number
}): Promise<ProjectMedia> {
  await requireAdmin()

  if (!uuidSchema.safeParse(params.mediaId).success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid media ID.')
  }

  try {
    const db = await getMongoDb()
    const existing = await db
      .collection<ProjectMedia>('project_media')
      .findOne({ id: params.mediaId }, { projection: { _id: 0 } })

    if (!existing) {
      throw new ServiceError('NOT_FOUND', 'Media record not found.')
    }
    if (existing.media_type !== 'image') {
      throw new ServiceError(
        'VALIDATION_ERROR',
        'Only image records can be replaced with an uploaded image file.',
      )
    }

    const updated = await db
      .collection<ProjectMedia>('project_media')
      .findOneAndUpdate(
        { id: params.mediaId },
        {
          $set: {
            media_url: params.publicUrl,
            thumbnail_url: params.publicUrl,
            storage_path: params.storagePath,
            mime_type: params.mimeType,
            file_size: params.fileSize,
          },
        },
        { returnDocument: 'after', projection: { _id: 0 } },
      )

    if (!updated) {
      throw new ServiceError('NOT_FOUND', 'Media record not found.')
    }

    if (existing.storage_path && existing.storage_path !== params.storagePath) {
      await deleteGridFSPaths(db, PORTFOLIO_IMAGES_BUCKET, [
        existing.storage_path,
      ]).catch(() => undefined)
    }

    return updated
  } catch (err) {
    throw mapMongoError(err, 'Failed to replace media record')
  }
}

export async function addProjectVideoEmbed(
  input: CreateVideoMediaInput,
): Promise<ProjectMedia> {
  await requireAdmin()

  const parsed = createVideoMediaSchema.safeParse(input)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid video media payload.',
      parsed.error.issues,
    )
  }

  const d = parsed.data
  const resolvedEmbed = parseVideoEmbedUrl(
    d.media_url,
    d.thumbnail_url ?? null,
  )

  const provider = d.embed_provider ?? resolvedEmbed.provider
  const metadata: Record<string, unknown> = {
    ...(d.metadata ?? {}),
    embedUrl: resolvedEmbed.embedUrl,
    originalUrl: resolvedEmbed.originalUrl,
    defaultAspectRatio: resolvedEmbed.defaultAspectRatio,
    supportsOfficialScript: resolvedEmbed.supportsOfficialScript,
    fallback: resolvedEmbed.fallback,
  }

  const cleanTitle = sanitizeTextMetadata(d.title)
  const cleanDesc = sanitizeTextMetadata(d.description)
  const cleanCaption = sanitizeTextMetadata(d.caption) ?? cleanTitle
  const isFeaturedWork = d.show_in_featured_works ?? d.featured

  try {
    const db = await getMongoDb()

    let resolvedClientId = d.client_id ?? null
    if (!resolvedClientId && d.project_id) {
      const parentProject = await db
        .collection<Project>('projects')
        .findOne(
          { id: d.project_id },
          { projection: { _id: 0, client_id: 1 } },
        )
      resolvedClientId = parentProject?.client_id ?? null
    }

    const doc: ProjectMedia = {
      id: crypto.randomUUID(),
      project_id: d.project_id,
      client_id: resolvedClientId,
      media_type: 'video',
      media_role: d.media_role,
      media_url: resolvedEmbed.canonicalUrl,
      original_url: resolvedEmbed.originalUrl,
      embed_url: resolvedEmbed.embedUrl,
      thumbnail_url:
        d.thumbnail_url ?? resolvedEmbed.suggestedThumbnailUrl ?? null,
      embed_provider: provider,
      embed_id: resolvedEmbed.embedId,
      title: cleanTitle,
      description: cleanDesc,
      category_id: d.category_id ?? null,
      show_in_portfolio: d.show_in_portfolio,
      show_in_client_showcase: d.show_in_client_showcase,
      show_in_featured_works: isFeaturedWork,
      featured: isFeaturedWork,
      status: d.status,
      verified_views: d.verified_views ?? null,
      verified_likes: d.verified_likes ?? null,
      verified_comments: d.verified_comments ?? null,
      followers_gained: d.followers_gained ?? null,
      metrics_measured_at: d.metrics_measured_at ?? null,
      metrics_verified_by: sanitizeTextMetadata(d.metrics_verified_by),
      storage_path: null,
      mime_type: null,
      file_size: null,
      width: null,
      height: null,
      alt_text: sanitizeTextMetadata(d.alt_text) ?? cleanTitle,
      caption: cleanCaption,
      display_order: d.display_order,
      metadata: metadata as unknown as Json,
      created_at: new Date().toISOString(),
    }

    await db.collection<ProjectMedia>('project_media').insertOne({ ...doc })
    return doc
  } catch (err) {
    throw mapMongoError(err, 'Failed to attach video embed to project')
  }
}

export async function updateProjectMedia(
  id: string,
  input: UpdateMediaInput,
): Promise<ProjectMedia> {
  await requireAdmin()

  if (!uuidSchema.safeParse(id).success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid media ID.')
  }

  const parsed = updateMediaSchema.safeParse(input)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid media update payload.',
      parsed.error.issues,
    )
  }

  const d = parsed.data

  try {
    const db = await getMongoDb()
    const existing = await db
      .collection<ProjectMedia>('project_media')
      .findOne({ id }, { projection: { _id: 0 } })

    if (!existing) {
      throw new ServiceError('NOT_FOUND', 'Media item not found.')
    }

    const updateFields: Partial<ProjectMedia> = {
      ...(d.project_id !== undefined ? { project_id: d.project_id } : {}),
      ...(d.client_id !== undefined ? { client_id: d.client_id } : {}),
      ...(d.media_role !== undefined ? { media_role: d.media_role } : {}),
      ...(d.thumbnail_url !== undefined ? { thumbnail_url: d.thumbnail_url } : {}),
      ...(d.title !== undefined ? { title: sanitizeTextMetadata(d.title) } : {}),
      ...(d.description !== undefined
        ? { description: sanitizeTextMetadata(d.description) }
        : {}),
      ...(d.category_id !== undefined ? { category_id: d.category_id } : {}),
      ...(d.show_in_portfolio !== undefined
        ? { show_in_portfolio: d.show_in_portfolio }
        : {}),
      ...(d.show_in_client_showcase !== undefined
        ? { show_in_client_showcase: d.show_in_client_showcase }
        : {}),
      ...(d.show_in_featured_works !== undefined
        ? {
            show_in_featured_works: d.show_in_featured_works,
            ...(d.featured === undefined
              ? { featured: d.show_in_featured_works }
              : {}),
          }
        : {}),
      ...(d.featured !== undefined
        ? {
            featured: d.featured,
            ...(d.show_in_featured_works === undefined
              ? { show_in_featured_works: d.featured }
              : {}),
          }
        : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
      ...(d.verified_views !== undefined
        ? { verified_views: d.verified_views }
        : {}),
      ...(d.verified_likes !== undefined
        ? { verified_likes: d.verified_likes }
        : {}),
      ...(d.verified_comments !== undefined
        ? { verified_comments: d.verified_comments }
        : {}),
      ...(d.followers_gained !== undefined
        ? { followers_gained: d.followers_gained }
        : {}),
      ...(d.metrics_measured_at !== undefined
        ? { metrics_measured_at: d.metrics_measured_at }
        : {}),
      ...(d.metrics_verified_by !== undefined
        ? { metrics_verified_by: sanitizeTextMetadata(d.metrics_verified_by) }
        : {}),
      ...(d.alt_text !== undefined
        ? { alt_text: sanitizeTextMetadata(d.alt_text) }
        : {}),
      ...(d.caption !== undefined
        ? { caption: sanitizeTextMetadata(d.caption) }
        : {}),
      ...(d.display_order !== undefined
        ? { display_order: d.display_order }
        : {}),
      ...(d.metadata !== undefined ? { metadata: d.metadata as Json } : {}),
    }

    if (d.media_url !== undefined && existing.media_type === 'video') {
      const resolved = parseVideoEmbedUrl(
        d.media_url,
        d.thumbnail_url ?? existing.thumbnail_url,
      )
      updateFields.media_url = resolved.canonicalUrl
      updateFields.original_url = resolved.originalUrl
      updateFields.embed_url = resolved.embedUrl
      updateFields.embed_provider = resolved.provider
      updateFields.embed_id = resolved.embedId
      updateFields.thumbnail_url =
        d.thumbnail_url !== undefined
          ? d.thumbnail_url
          : existing.thumbnail_url ?? resolved.suggestedThumbnailUrl
      updateFields.metadata = {
        ...((existing.metadata as Record<string, unknown>) ?? {}),
        ...(d.metadata ?? {}),
        embedUrl: resolved.embedUrl,
        originalUrl: resolved.originalUrl,
        defaultAspectRatio: resolved.defaultAspectRatio,
        supportsOfficialScript: resolved.supportsOfficialScript,
        fallback: resolved.fallback,
      } as unknown as Json
    }

    const updated = await db
      .collection<ProjectMedia>('project_media')
      .findOneAndUpdate(
        { id },
        { $set: updateFields },
        { returnDocument: 'after', projection: { _id: 0 } },
      )

    if (!updated) {
      throw new ServiceError('NOT_FOUND', 'Media item not found.')
    }

    return updated
  } catch (err) {
    throw mapMongoError(err, 'Failed to update media item')
  }
}

export async function reorderProjectMedia(
  projectId: string,
  orderedIds: string[],
): Promise<void> {
  await requireAdmin()

  if (!uuidSchema.safeParse(projectId).success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid project ID.')
  }

  const parsed = reorderIdsSchema.safeParse(orderedIds)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid media reorder payload.',
      parsed.error.issues,
    )
  }

  try {
    const db = await getMongoDb()
    await Promise.all(
      parsed.data.map((mediaId, index) =>
        db
          .collection<ProjectMedia>('project_media')
          .updateOne(
            { id: mediaId, project_id: projectId },
            { $set: { display_order: index } },
          ),
      ),
    )
  } catch (err) {
    throw mapMongoError(err, 'Failed to reorder project media')
  }
}

export async function deleteProjectMedia(id: string): Promise<void> {
  await requireAdmin()

  if (!uuidSchema.safeParse(id).success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid media ID.')
  }

  try {
    const db = await getMongoDb()
    const existing = await db
      .collection<ProjectMedia>('project_media')
      .findOne(
        { id },
        { projection: { _id: 0, id: 1, storage_path: 1 } },
      )

    if (!existing) {
      throw new ServiceError('NOT_FOUND', 'Media item not found.')
    }

    await db.collection<ProjectMedia>('project_media').deleteOne({ id })

    if (existing.storage_path) {
      await deleteGridFSPaths(db, PORTFOLIO_IMAGES_BUCKET, [
        existing.storage_path,
      ]).catch(() => undefined)
    }
  } catch (err) {
    throw mapMongoError(err, 'Failed to delete media item')
  }
}

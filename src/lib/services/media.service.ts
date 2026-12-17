import type { SupabaseClient } from '@supabase/supabase-js'
import type { Category, Database, Json, MediaRole, ProjectMedia } from '@/types/database'
import {
  deleteProjectImageFromStorage,
  uploadProjectImageToStorage,
} from '@/lib/media/imageStorage'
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
import { requireAdmin } from './auth.service'
import { mapSupabaseError, ServiceError } from './errors'

export type ProjectMediaWithProject = ProjectMedia & {
  project: { id: string; title: string; slug: string; status?: string } | null
  category?: Category | null
  client?: { id: string; name: string; slug: string; logo_url: string | null } | null
}

export async function listProjectMedia(
  supabase: SupabaseClient<Database>,
  projectId: string,
): Promise<ProjectMedia[]> {
  if (!uuidSchema.safeParse(projectId).success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid project ID.')
  }

  const { data, error } = await supabase
    .from('project_media')
    .select('*')
    .eq('project_id', projectId)
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) {
    throw mapSupabaseError(error, 'Failed to load project media')
  }

  return data ?? []
}

export async function listAllMediaLibrary(
  supabase: SupabaseClient<Database>,
): Promise<ProjectMediaWithProject[]> {
  await requireAdmin(supabase)

  const { data, error } = await supabase
    .from('project_media')
    .select('*, projects(id, title, slug, status), categories(*)')
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false })

  if (error) {
    throw mapSupabaseError(error, 'Failed to load media library')
  }

  type JoinedRow = ProjectMedia & {
    projects: { id: string; title: string; slug: string; status: string } | null
    categories: Category | null
  }

  return ((data as unknown as JoinedRow[] | null) ?? []).map((row) => {
    const { projects, categories, ...media } = row
    return {
      ...media,
      project: projects ?? null,
      category: categories ?? null,
    }
  })
}

export async function listVideoMediaLibrary(
  supabase: SupabaseClient<Database>,
): Promise<ProjectMediaWithProject[]> {
  await requireAdmin(supabase)

  const { data, error } = await supabase
    .from('project_media')
    .select('*, projects(id, title, slug, status), categories(*)')
    .eq('media_type', 'video')
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false })

  if (error) {
    throw mapSupabaseError(error, 'Failed to load video library')
  }

  type JoinedRow = ProjectMedia & {
    projects: { id: string; title: string; slug: string; status: string } | null
    categories: Category | null
  }

  return ((data as unknown as JoinedRow[] | null) ?? []).map((row) => {
    const { projects, categories, ...media } = row
    return {
      ...media,
      project: projects ?? null,
      category: categories ?? null,
    }
  })
}

export async function listPublishedShowcaseVideos(
  supabase: SupabaseClient<Database>,
  limit = 15,
): Promise<ProjectMediaWithProject[]> {
  const [{ data, error }, { data: clientRows }] = await Promise.all([
    supabase
      .from('project_media')
      .select('*, projects!inner(id, title, slug, status, client_id), categories(*)')
      .eq('media_type', 'video')
      .eq('status', 'published')
      .eq('show_in_portfolio', true)
      .eq('projects.status', 'published')
      .order('featured', { ascending: false })
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false })
      .limit(limit),
    supabase.from('clients').select('id, name, slug, logo_url'),
  ])

  if (error) {
    return []
  }

  const clientMap = new Map((clientRows ?? []).map((c) => [c.id, c]))

  type JoinedRow = ProjectMedia & {
    projects: {
      id: string
      title: string
      slug: string
      status: string
      client_id: string | null
    } | null
    categories: Category | null
  }

  return ((data as unknown as JoinedRow[] | null) ?? []).map((row) => {
    const { projects, categories, ...media } = row
    const resolvedClientId = media.client_id ?? projects?.client_id ?? null
    const resolvedClient = resolvedClientId
      ? clientMap.get(resolvedClientId) ?? null
      : null
    return {
      ...media,
      client_id: resolvedClientId,
      project: projects ?? null,
      category: categories ?? null,
      client: resolvedClient,
    }
  })
}

export async function listHeroFeaturedInstagramReels(
  supabase: SupabaseClient<Database>,
  limit = 15,
): Promise<ProjectMediaWithProject[]> {
  const [{ data, error }, { data: clientRows }] = await Promise.all([
    supabase
      .from('project_media')
      .select('*, projects!inner(id, title, slug, status, client_id), categories(*)')
      .eq('media_type', 'video')
      .eq('status', 'published')
      .eq('show_in_portfolio', true)
      .in('embed_provider', ['instagram_reel', 'instagram_post'])
      .or('featured.eq.true,show_in_featured_works.eq.true')
      .eq('projects.status', 'published')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false })
      .limit(limit),
    supabase.from('clients').select('id, name, slug, logo_url'),
  ])

  if (error) {
    return []
  }

  const clientMap = new Map((clientRows ?? []).map((c) => [c.id, c]))

  type JoinedRow = ProjectMedia & {
    projects: {
      id: string
      title: string
      slug: string
      status: string
      client_id: string | null
    } | null
    categories: Category | null
  }

  return ((data as unknown as JoinedRow[] | null) ?? [])
    .filter((row) => {
      try {
        const parsed = parseVideoEmbedUrl(row.media_url, row.thumbnail_url)
        return (
          parsed.provider === 'instagram_reel' ||
          parsed.provider === 'instagram_post'
        )
      } catch {
        return false
      }
    })
    .map((row) => {
      const { projects, categories, ...media } = row
      const resolvedClientId = media.client_id ?? projects?.client_id ?? null
      const resolvedClient = resolvedClientId
        ? clientMap.get(resolvedClientId) ?? null
        : null
      return {
        ...media,
        client_id: resolvedClientId,
        project: projects ?? null,
        category: categories ?? null,
        client: resolvedClient,
      }
    })
}

export async function addProjectImageMedia(
  supabase: SupabaseClient<Database>,
  input: CreateImageMediaInput,
): Promise<ProjectMedia> {
  await requireAdmin(supabase)

  const parsed = createImageMediaSchema.safeParse(input)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid image media payload.',
      parsed.error.issues,
    )
  }

  const d = parsed.data
  const { data, error } = await supabase
    .from('project_media')
    .insert({
      project_id: d.project_id,
      client_id: d.client_id ?? null,
      media_type: 'image',
      media_role: d.media_role,
      media_url: d.media_url,
      thumbnail_url: d.thumbnail_url ?? d.media_url,
      title: sanitizeTextMetadata(d.title),
      description: sanitizeTextMetadata(d.description),
      category_id: d.category_id ?? null,
      show_in_portfolio: d.show_in_portfolio,
      show_in_client_showcase: d.show_in_client_showcase,
      status: d.status,
      embed_provider: null,
      storage_path: d.storage_path ?? null,
      mime_type: d.mime_type ?? null,
      file_size: d.file_size ?? null,
      width: d.width ?? null,
      height: d.height ?? null,
      alt_text: sanitizeTextMetadata(d.alt_text),
      caption: sanitizeTextMetadata(d.caption),
      display_order: d.display_order,
      metadata: (d.metadata ?? {}) as Json,
    })
    .select('*')
    .single()

  if (error) {
    throw mapSupabaseError(error, 'Failed to attach image to project')
  }

  return data
}

export async function uploadAndAttachProjectImage(
  supabase: SupabaseClient<Database>,
  params: {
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
  },
): Promise<ProjectMedia> {
  await requireAdmin(supabase)
  params.onProgress?.(15, 'Validating image')

  params.onProgress?.(45, 'Uploading to Supabase Storage')
  const uploaded = await uploadProjectImageToStorage(
    supabase,
    params.projectId,
    params.file,
  )

  params.onProgress?.(80, 'Saving media metadata')
  try {
    const created = await addProjectImageMedia(supabase, {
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
    })
    params.onProgress?.(100, 'Complete')
    return created
  } catch (err) {
    await deleteProjectImageFromStorage(supabase, uploaded.storagePath).catch(
      () => undefined,
    )
    throw err
  }
}

export async function replaceProjectImageMedia(
  supabase: SupabaseClient<Database>,
  params: {
    mediaId: string
    file: File
    onProgress?: (percent: number, stage: string) => void
  },
): Promise<ProjectMedia> {
  await requireAdmin(supabase)

  if (!uuidSchema.safeParse(params.mediaId).success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid media ID.')
  }

  const { data: existing, error: fetchError } = await supabase
    .from('project_media')
    .select('*')
    .eq('id', params.mediaId)
    .maybeSingle()

  if (fetchError) {
    throw mapSupabaseError(fetchError, 'Failed to locate existing media record')
  }
  if (!existing) {
    throw new ServiceError('NOT_FOUND', 'Media record not found.')
  }
  if (existing.media_type !== 'image') {
    throw new ServiceError(
      'VALIDATION_ERROR',
      'Only image records can be replaced with an uploaded image file.',
    )
  }

  params.onProgress?.(20, 'Uploading replacement image')
  const uploaded = await uploadProjectImageToStorage(
    supabase,
    existing.project_id,
    params.file,
  )

  params.onProgress?.(75, 'Updating media record')
  try {
    const { data: updated, error: updateError } = await supabase
      .from('project_media')
      .update({
        media_url: uploaded.publicUrl,
        thumbnail_url: uploaded.publicUrl,
        storage_path: uploaded.storagePath,
        mime_type: uploaded.mimeType,
        file_size: uploaded.fileSize,
      })
      .eq('id', params.mediaId)
      .select('*')
      .single()

    if (updateError) {
      throw mapSupabaseError(updateError, 'Failed to update media record')
    }

    if (existing.storage_path) {
      await deleteProjectImageFromStorage(supabase, existing.storage_path).catch(
        () => undefined,
      )
    }

    params.onProgress?.(100, 'Replaced')
    return updated
  } catch (err) {
    await deleteProjectImageFromStorage(supabase, uploaded.storagePath).catch(
      () => undefined,
    )
    throw err
  }
}

export async function addProjectVideoEmbed(
  supabase: SupabaseClient<Database>,
  input: CreateVideoMediaInput,
): Promise<ProjectMedia> {
  await requireAdmin(supabase)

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

  let resolvedClientId = d.client_id ?? null
  if (!resolvedClientId && d.project_id) {
    const { data: parentProject } = await supabase
      .from('projects')
      .select('client_id')
      .eq('id', d.project_id)
      .maybeSingle()
    resolvedClientId = parentProject?.client_id ?? null
  }

  const { data, error } = await supabase
    .from('project_media')
    .insert({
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
      alt_text: sanitizeTextMetadata(d.alt_text) ?? cleanTitle,
      caption: cleanCaption,
      display_order: d.display_order,
      metadata: metadata as unknown as Json,
    })
    .select('*')
    .single()

  if (error) {
    throw mapSupabaseError(error, 'Failed to attach video embed to project')
  }

  return data
}

export async function updateProjectMedia(
  supabase: SupabaseClient<Database>,
  id: string,
  input: UpdateMediaInput,
): Promise<ProjectMedia> {
  await requireAdmin(supabase)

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
  const { data: existing, error: fetchError } = await supabase
    .from('project_media')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (fetchError) {
    throw mapSupabaseError(fetchError, 'Failed to locate media item')
  }
  if (!existing) {
    throw new ServiceError('NOT_FOUND', 'Media item not found.')
  }

  const updateFields: Database['public']['Tables']['project_media']['Update'] = {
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
          ...(d.featured === undefined ? { featured: d.show_in_featured_works } : {}),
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
    ...(d.verified_views !== undefined ? { verified_views: d.verified_views } : {}),
    ...(d.verified_likes !== undefined ? { verified_likes: d.verified_likes } : {}),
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
    ...(d.display_order !== undefined ? { display_order: d.display_order } : {}),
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

  const { data, error } = await supabase
    .from('project_media')
    .update(updateFields)
    .eq('id', id)
    .select('*')
    .single()

  if (error) {
    throw mapSupabaseError(error, 'Failed to update media item')
  }

  return data
}

export async function reorderProjectMedia(
  supabase: SupabaseClient<Database>,
  projectId: string,
  orderedIds: string[],
): Promise<void> {
  await requireAdmin(supabase)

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

  for (let index = 0; index < parsed.data.length; index += 1) {
    const mediaId = parsed.data[index]
    const { error } = await supabase
      .from('project_media')
      .update({ display_order: index })
      .eq('id', mediaId)
      .eq('project_id', projectId)

    if (error) {
      throw mapSupabaseError(error, 'Failed to reorder project media')
    }
  }
}

export async function deleteProjectMedia(
  supabase: SupabaseClient<Database>,
  id: string,
): Promise<void> {
  await requireAdmin(supabase)

  if (!uuidSchema.safeParse(id).success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid media ID.')
  }

  const { data: existing, error: fetchError } = await supabase
    .from('project_media')
    .select('id, storage_path')
    .eq('id', id)
    .maybeSingle()

  if (fetchError) {
    throw mapSupabaseError(fetchError, 'Failed to locate media item')
  }

  if (!existing) {
    throw new ServiceError('NOT_FOUND', 'Media item not found.')
  }

  const { error: deleteError } = await supabase
    .from('project_media')
    .delete()
    .eq('id', id)

  if (deleteError) {
    throw mapSupabaseError(deleteError, 'Failed to delete media item')
  }

  if (existing.storage_path) {
    await deleteProjectImageFromStorage(supabase, existing.storage_path)
  }
}

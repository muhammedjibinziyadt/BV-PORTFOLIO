import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  Category,
  Client,
  ClientWithStats,
  Database,
  Project,
  ProjectMedia,
  ProjectWithRelations,
} from '@/types/database'
import { slugSchema } from '@/lib/schemas/category'
import {
  createClientSchema,
  updateClientSchema,
  type CreateClientInput,
  type UpdateClientInput,
} from '@/lib/schemas/client'
import { uuidSchema } from '@/lib/schemas/url'
import { sanitizeTextMetadata } from '@/lib/media/videoEmbed'
import { slugify } from '@/utils/slug'
import { requireAdmin } from './auth.service'
import { mapSupabaseError, ServiceError } from './errors'
import type { ProjectMediaWithProject } from './media.service'

export interface PublicClientPortfolioResult {
  client: Client
  projects: ProjectWithRelations[]
  mediaItems: ProjectMediaWithProject[]
  featuredVideos: ProjectMediaWithProject[]
  categories: Category[]
}

export async function listPublicClientsWithStats(
  supabase: SupabaseClient<Database>,
): Promise<ClientWithStats[]> {
  const [clientsRes, projectsRes, mediaRes] = await Promise.all([
    supabase
      .from('clients')
      .select('*')
      .eq('status', 'active')
      .order('display_order', { ascending: true })
      .order('name', { ascending: true }),
    supabase
      .from('projects')
      .select('id, client_id, client_name, thumbnail_url, category_id, categories(*)')
      .eq('status', 'published')
      .eq('show_in_client_showcase', true),
    supabase
      .from('project_media')
      .select(
        'id, project_id, client_id, media_type, media_url, thumbnail_url, show_in_client_showcase, show_in_featured_works, category_id, categories(name), projects!inner(id, client_id, status)',
      )
      .eq('status', 'published')
      .eq('show_in_client_showcase', true)
      .eq('projects.status', 'published'),
  ])

  if (clientsRes.error) {
    throw mapSupabaseError(clientsRes.error, 'Failed to load clients')
  }

  const clients = clientsRes.data ?? []
  type ProjectRow = {
    id: string
    client_id: string | null
    client_name: string | null
    thumbnail_url: string | null
    categories: Category | null
  }
  type MediaRow = {
    id: string
    project_id: string
    client_id: string | null
    media_type: string
    media_url: string
    thumbnail_url: string | null
    show_in_featured_works: boolean
    categories: { name: string } | null
    projects: { id: string; client_id: string | null; status: string } | null
  }

  const projectRows =
    (projectsRes.data as unknown as ProjectRow[] | null) ?? []
  const mediaRows = (mediaRes.data as unknown as MediaRow[] | null) ?? []

  return clients.map((client) => {
    const lowerName = client.name.trim().toLowerCase()
    const clientProjects = projectRows.filter(
      (p) =>
        p.client_id === client.id ||
        (!p.client_id && p.client_name?.trim().toLowerCase() === lowerName),
    )
    const clientProjectIds = new Set(clientProjects.map((p) => p.id))
    const clientMedia = mediaRows.filter(
      (m) =>
        m.client_id === client.id ||
        m.projects?.client_id === client.id ||
        clientProjectIds.has(m.project_id),
    )

    const categorySet = new Set<string>(client.work_categories ?? [])
    for (const p of clientProjects) {
      if (p.categories?.name) categorySet.add(p.categories.name)
    }
    for (const m of clientMedia) {
      if (m.categories?.name) categorySet.add(m.categories.name)
    }

    const firstImage = clientMedia.find((m) => m.media_type === 'image')
    const firstVideoThumb = clientMedia.find((m) => Boolean(m.thumbnail_url))
    const coverImageUrl =
      clientProjects.find((p) => p.thumbnail_url)?.thumbnail_url ??
      firstImage?.media_url ??
      firstVideoThumb?.thumbnail_url ??
      client.logo_url ??
      null

    return {
      ...client,
      published_projects_count: clientProjects.length,
      published_media_count: clientMedia.length,
      featured_videos_count: clientMedia.filter(
        (m) => m.media_type === 'video' && m.show_in_featured_works,
      ).length,
      resolved_categories: Array.from(categorySet),
      cover_image_url: coverImageUrl,
    }
  })
}

export function isClientSchemaMissingError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const e = err as {
    code?: unknown
    message?: unknown
    details?: { code?: unknown; message?: unknown } | unknown
  }
  const code = typeof e.code === 'string' ? e.code : ''
  const nestedCode =
    e.details && typeof e.details === 'object' && 'code' in e.details
      ? String((e.details as { code?: unknown }).code ?? '')
      : ''
  const msg = typeof e.message === 'string' ? e.message.toLowerCase() : ''
  const nestedMsg =
    e.details && typeof e.details === 'object' && 'message' in e.details
      ? String((e.details as { message?: unknown }).message ?? '').toLowerCase()
      : ''

  for (const c of [code, nestedCode]) {
    if (c === 'PGRST205' || c === 'PGRST200' || c === '42P01' || c === '42703') {
      return true
    }
  }
  const combined = `${msg} ${nestedMsg}`
  return (
    combined.includes('schema cache') ||
    combined.includes('does not exist') ||
    combined.includes('could not find the table') ||
    combined.includes('could not find a relationship')
  )
}

export async function listFeaturedClientVideos(
  supabase: SupabaseClient<Database>,
  limit = 16,
  clientId?: string,
): Promise<ProjectMediaWithProject[]> {
  let query = supabase
    .from('project_media')
    .select('*, projects!inner(id, title, slug, status), categories(*)')
    .eq('media_type', 'video')
    .eq('status', 'published')
    .eq('show_in_featured_works', true)
    .eq('projects.status', 'published')
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false })
    .limit(limit)

  if (clientId) {
    query = query.eq('client_id', clientId)
  }

  const [{ data, error }, { data: clientRows }] = await Promise.all([
    query,
    supabase.from('clients').select('id, name, slug, logo_url'),
  ])

  if (error) {
    return []
  }

  const clientMap = new Map(
    (clientRows ?? []).map((c) => [c.id, c]),
  )

  type JoinedRow = ProjectMedia & {
    projects: {
      id: string
      title: string
      slug: string
      status: string
    } | null
    categories: Category | null
  }

  return ((data as unknown as JoinedRow[] | null) ?? []).map((row) => {
    const { projects, categories, ...media } = row
    const resolvedClient = media.client_id ? clientMap.get(media.client_id) ?? null : null
    return {
      ...media,
      project: projects ? { ...projects, client_id: media.client_id } : null,
      category: categories ?? null,
      client: resolvedClient,
    }
  })
}

export async function getPublicClientPortfolio(
  supabase: SupabaseClient<Database>,
  slug: string,
): Promise<PublicClientPortfolioResult | null> {
  const parsedSlug = slugSchema.safeParse(slug)
  if (!parsedSlug.success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid client slug.')
  }

  const { data: client, error: clientError } = await supabase
    .from('clients')
    .select('*')
    .eq('slug', parsedSlug.data)
    .eq('status', 'active')
    .maybeSingle()

  if (clientError) {
    throw mapSupabaseError(clientError, 'Failed to load client profile')
  }
  if (!client) return null

  const [projectsRes, mediaRes, allCatsRes] = await Promise.all([
    supabase
      .from('projects')
      .select('*, categories(*), project_media(*)')
      .eq('status', 'published')
      .eq('show_in_client_showcase', true)
      .or(`client_id.eq.${client.id},client_name.ilike.${client.name}`)
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false }),
    supabase
      .from('project_media')
      .select('*, projects!inner(id, title, slug, status), categories(*)')
      .eq('status', 'published')
      .eq('show_in_client_showcase', true)
      .eq('projects.status', 'published')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: false }),
    supabase
      .from('categories')
      .select('*')
      .eq('status', 'active')
      .order('display_order', { ascending: true }),
  ])

  if (projectsRes.error) {
    throw mapSupabaseError(projectsRes.error, 'Failed to load client projects')
  }

  type ProjectJoin = Project & {
    categories: Category | null
    project_media: ProjectMedia[] | null
  }

  const projects: ProjectWithRelations[] = (
    (projectsRes.data as unknown as ProjectJoin[] | null) ?? []
  ).map(({ categories, project_media, ...proj }) => ({
    ...proj,
    category: categories ?? null,
    media: [...(project_media ?? [])]
      .filter((m) => m.status === 'published' && m.show_in_client_showcase)
      .sort((a, b) => a.display_order - b.display_order),
  }))

  const projectIds = new Set(projects.map((p) => p.id))

  type MediaJoin = ProjectMedia & {
    projects: {
      id: string
      title: string
      slug: string
      status: string
    } | null
    categories: Category | null
  }

  const rawMedia = (mediaRes.data as unknown as MediaJoin[] | null) ?? []
  const mediaItems: ProjectMediaWithProject[] = rawMedia
    .filter(
      (m) =>
        m.client_id === client.id ||
        projectIds.has(m.project_id),
    )
    .map(({ projects: p, categories: c, ...media }) => ({
      ...media,
      project: p ? { ...p, client_id: media.client_id ?? client.id } : null,
      category: c ?? null,
      client: {
        id: client.id,
        name: client.name,
        slug: client.slug,
        logo_url: client.logo_url,
      },
    }))

  const featuredVideos = mediaItems.filter(
    (m) => m.media_type === 'video' && m.show_in_featured_works,
  )

  return {
    client,
    projects,
    mediaItems,
    featuredVideos,
    categories: allCatsRes.data ?? [],
  }
}

export async function listAllClientsAdmin(
  supabase: SupabaseClient<Database>,
): Promise<ClientWithStats[]> {
  await requireAdmin(supabase)

  const [clientsRes, projectsRes, mediaRes] = await Promise.all([
    supabase
      .from('clients')
      .select('*')
      .order('display_order', { ascending: true })
      .order('name', { ascending: true }),
    supabase
      .from('projects')
      .select('id, client_id, client_name, thumbnail_url, status, categories(*)'),
    supabase
      .from('project_media')
      .select(
        'id, project_id, client_id, media_type, media_url, thumbnail_url, status, show_in_featured_works, categories(name)',
      ),
  ])

  if (clientsRes.error) {
    throw mapSupabaseError(clientsRes.error, 'Failed to load admin clients')
  }

  type ProjRow = {
    id: string
    client_id: string | null
    client_name: string | null
    thumbnail_url: string | null
    status: string
    categories: Category | null
  }
  type MediaRow = {
    id: string
    project_id: string
    client_id: string | null
    media_type: string
    media_url: string
    thumbnail_url: string | null
    status: string
    show_in_featured_works: boolean
    categories: { name: string } | null
  }

  const projectRows = (projectsRes.data as unknown as ProjRow[] | null) ?? []
  const mediaRows = (mediaRes.data as unknown as MediaRow[] | null) ?? []

  return (clientsRes.data ?? []).map((client) => {
    const lowerName = client.name.trim().toLowerCase()
    const clientProjects = projectRows.filter(
      (p) =>
        p.client_id === client.id ||
        (!p.client_id && p.client_name?.trim().toLowerCase() === lowerName),
    )
    const projIds = new Set(clientProjects.map((p) => p.id))
    const clientMedia = mediaRows.filter(
      (m) => m.client_id === client.id || projIds.has(m.project_id),
    )

    const catSet = new Set<string>(client.work_categories ?? [])
    for (const p of clientProjects) {
      if (p.categories?.name) catSet.add(p.categories.name)
    }
    for (const m of clientMedia) {
      if (m.categories?.name) catSet.add(m.categories.name)
    }

    return {
      ...client,
      published_projects_count: clientProjects.filter(
        (p) => p.status === 'published',
      ).length,
      published_media_count: clientMedia.filter((m) => m.status === 'published')
        .length,
      featured_videos_count: clientMedia.filter(
        (m) => m.media_type === 'video' && m.show_in_featured_works,
      ).length,
      resolved_categories: Array.from(catSet),
      cover_image_url:
        clientProjects.find((p) => p.thumbnail_url)?.thumbnail_url ??
        clientMedia.find((m) => m.media_type === 'image')?.media_url ??
        client.logo_url ??
        null,
    }
  })
}

export async function listClientMediaAdmin(
  supabase: SupabaseClient<Database>,
): Promise<ProjectMediaWithProject[]> {
  await requireAdmin(supabase)

  const [{ data, error }, { data: clientRows, error: clientsErr }] =
    await Promise.all([
      supabase
        .from('project_media')
        .select('*, projects(id, title, slug, status), categories(*)')
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: false }),
      supabase.from('clients').select('id, name, slug, logo_url'),
    ])

  if (error) {
    throw mapSupabaseError(error, 'Failed to load client works media')
  }
  if (clientsErr && isClientSchemaMissingError(clientsErr)) {
    throw mapSupabaseError(clientsErr, 'Client Showcase database migration is pending')
  }

  const clientMap = new Map((clientRows ?? []).map((c) => [c.id, c]))

  type JoinedRow = ProjectMedia & {
    projects: {
      id: string
      title: string
      slug: string
      status: string
    } | null
    categories: Category | null
  }

  return ((data as unknown as JoinedRow[] | null) ?? []).map((row) => {
    const { projects, categories, ...media } = row
    const resolvedClient = media.client_id
      ? clientMap.get(media.client_id) ?? null
      : null
    return {
      ...media,
      project: projects ? { ...projects, client_id: media.client_id } : null,
      category: categories ?? null,
      client: resolvedClient,
    }
  })
}

export async function createClientAdmin(
  supabase: SupabaseClient<Database>,
  input: CreateClientInput,
): Promise<Client> {
  await requireAdmin(supabase)

  const parsed = createClientSchema.safeParse(input)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid client data.',
      parsed.error.issues,
    )
  }

  const slug = parsed.data.slug ?? slugify(parsed.data.name)
  const slugCheck = slugSchema.safeParse(slug)
  if (!slugCheck.success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid client slug.')
  }

  const { data, error } = await supabase
    .from('clients')
    .insert({
      name: sanitizeTextMetadata(parsed.data.name) ?? parsed.data.name,
      slug: slugCheck.data,
      logo_url: parsed.data.logo_url ?? null,
      short_description: sanitizeTextMetadata(parsed.data.short_description),
      industry: sanitizeTextMetadata(parsed.data.industry),
      work_categories: parsed.data.work_categories ?? [],
      featured: parsed.data.featured,
      display_order: parsed.data.display_order,
      status: parsed.data.status,
    })
    .select('*')
    .single()

  if (error) {
    throw mapSupabaseError(error, 'Failed to create client')
  }

  return data
}

export async function updateClientAdmin(
  supabase: SupabaseClient<Database>,
  id: string,
  input: UpdateClientInput,
): Promise<Client> {
  await requireAdmin(supabase)

  if (!uuidSchema.safeParse(id).success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid client ID.')
  }

  const parsed = updateClientSchema.safeParse(input)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid client update payload.',
      parsed.error.issues,
    )
  }

  const d = parsed.data
  const { data, error } = await supabase
    .from('clients')
    .update({
      ...(d.name !== undefined
        ? { name: sanitizeTextMetadata(d.name) ?? d.name }
        : {}),
      ...(d.slug !== undefined ? { slug: d.slug } : {}),
      ...(d.logo_url !== undefined ? { logo_url: d.logo_url } : {}),
      ...(d.short_description !== undefined
        ? { short_description: sanitizeTextMetadata(d.short_description) }
        : {}),
      ...(d.industry !== undefined
        ? { industry: sanitizeTextMetadata(d.industry) }
        : {}),
      ...(d.work_categories !== undefined
        ? { work_categories: d.work_categories }
        : {}),
      ...(d.featured !== undefined ? { featured: d.featured } : {}),
      ...(d.display_order !== undefined ? { display_order: d.display_order } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
    })
    .eq('id', id)
    .select('*')
    .single()

  if (error) {
    throw mapSupabaseError(error, 'Failed to update client')
  }

  return data
}

/**
 * Ensures a published container project exists for the selected client so posters
 * and external video embeds created in Client Works satisfy project_media FK rules
 * without creating duplicate client records or hiding items unnecessarily.
 */
export async function ensureClientShowcaseProject(
  supabase: SupabaseClient<Database>,
  clientId: string,
  categoryId?: string | null,
): Promise<Project> {
  await requireAdmin(supabase)

  if (!uuidSchema.safeParse(clientId).success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid client ID.')
  }

  const { data: client, error: clientError } = await supabase
    .from('clients')
    .select('*')
    .eq('id', clientId)
    .maybeSingle()

  if (clientError) {
    throw mapSupabaseError(clientError, 'Failed to locate client')
  }
  if (!client) {
    throw new ServiceError('NOT_FOUND', 'Client record not found.')
  }

  const { data: existingProject } = await supabase
    .from('projects')
    .select('*')
    .eq('client_id', client.id)
    .order('status', { ascending: false })
    .order('display_order', { ascending: true })
    .limit(1)
    .maybeSingle()

  if (existingProject) {
    return existingProject
  }

  const baseSlug = slugify(`${client.slug}-works`) || `client-${client.slug}`
  const { data: slugConflict } = await supabase
    .from('projects')
    .select('id')
    .eq('slug', baseSlug)
    .maybeSingle()

  const finalSlug = slugConflict ? `${baseSlug}-${Date.now().toString(36)}` : baseSlug

  const { data: created, error: createError } = await supabase
    .from('projects')
    .insert({
      title: `${client.name} Creative Works`,
      slug: finalSlug,
      description: client.short_description ?? `Creative deliverables for ${client.name}.`,
      client_name: client.name,
      client_id: client.id,
      category_id: categoryId ?? null,
      project_type: client.industry ?? 'Client Showcase',
      show_in_portfolio: true,
      show_in_client_showcase: true,
      featured: false,
      display_order: client.display_order,
      status: 'published',
    })
    .select('*')
    .single()

  if (createError) {
    throw mapSupabaseError(createError, 'Failed to initialize client showcase project')
  }

  return created
}

import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  Category,
  Database,
  Project,
  ProjectMedia,
  ProjectWithRelations,
} from '@/types/database'
import { reorderIdsSchema, slugSchema } from '@/lib/schemas/category'
import { uuidSchema } from '@/lib/schemas/url'
import {
  createProjectSchema,
  projectFilterSchema,
  updateProjectSchema,
  type CreateProjectInput,
  type ProjectFilterInput,
  type UpdateProjectInput,
} from '@/lib/schemas/project'
import { slugify } from '@/utils/slug'
import { requireAdmin } from './auth.service'
import { mapSupabaseError, ServiceError } from './errors'

export interface AdminDashboardMetrics {
  totalProjects: number
  publishedProjects: number
  draftProjects: number
  archivedProjects: number
  featuredProjects: number
  totalCategories: number
  activeCategories: number
}

type ProjectJoinRow = Project & {
  categories: Category | null
  project_media: ProjectMedia[] | null
}

function normalizeProjectRow(
  row: ProjectJoinRow,
  includeDraftMedia = false,
): ProjectWithRelations {
  const { categories, project_media, ...project } = row
  const visibleMedia = includeDraftMedia
    ? project_media ?? []
    : (project_media ?? []).filter((m) => m.status !== 'draft')
  const sortedMedia = [...visibleMedia]
    .filter((m) => includeDraftMedia || m.show_in_portfolio !== false)
    .sort((a, b) => a.display_order - b.display_order)
  return {
    ...project,
    category: categories ?? null,
    media: sortedMedia,
  }
}

export interface PaginatedProjectsResult {
  items: ProjectWithRelations[]
  totalCount: number
  hasMore: boolean
  limit: number
  offset: number
}

export async function queryPublishedProjectsPaginated(
  supabase: SupabaseClient<Database>,
  filters: ProjectFilterInput = {},
): Promise<PaginatedProjectsResult> {
  const parsed = projectFilterSchema.safeParse(filters)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid project filter parameters.',
      parsed.error.issues,
    )
  }

  const f = parsed.data
  let resolvedCategoryId = f.categoryId

  if (!resolvedCategoryId && f.categorySlug) {
    const { data: cat, error: catError } = await supabase
      .from('categories')
      .select('id')
      .eq('slug', f.categorySlug)
      .eq('status', 'active')
      .maybeSingle()

    if (catError) {
      throw mapSupabaseError(catError, 'Failed to resolve category filter')
    }
    if (!cat) {
      return {
        items: [],
        totalCount: 0,
        hasMore: false,
        limit: f.limit,
        offset: f.offset,
      }
    }
    resolvedCategoryId = cat.id
  }

  // Media Type / Provider Filtering
  let mediaMatchingProjectIds: string[] | null = null
  if (f.mediaType && f.mediaType !== 'all') {
    let mediaQuery = supabase
      .from('project_media')
      .select('project_id')
      .eq('status', 'published')
      .eq('show_in_portfolio', true)

    if (f.mediaType === 'images') {
      mediaQuery = mediaQuery.eq('media_type', 'image')
    } else if (f.mediaType === 'videos') {
      mediaQuery = mediaQuery.eq('media_type', 'video')
    } else if (f.mediaType === 'youtube') {
      mediaQuery = mediaQuery
        .eq('media_type', 'video')
        .in('embed_provider', ['youtube', 'youtube_short'])
    } else {
      mediaQuery = mediaQuery
        .eq('media_type', 'video')
        .eq('embed_provider', f.mediaType)
    }

    const { data: mediaRows, error: mediaErr } = await mediaQuery
    if (mediaErr) {
      throw mapSupabaseError(mediaErr, 'Failed to filter projects by media type')
    }

    mediaMatchingProjectIds = Array.from(
      new Set((mediaRows ?? []).map((row) => row.project_id)),
    )

    if (mediaMatchingProjectIds.length === 0) {
      return {
        items: [],
        totalCount: 0,
        hasMore: false,
        limit: f.limit,
        offset: f.offset,
      }
    }
  }

  const buildQuery = (filterPortfolioVisibility: boolean) => {
    let q = supabase
      .from('projects')
      .select('*, categories(*), project_media(*)', { count: 'exact' })
      .eq('status', 'published')
    if (filterPortfolioVisibility) {
      q = q.eq('show_in_portfolio', true)
    }
    return q
  }

  const applyFiltersAndOrder = (
    q: ReturnType<typeof buildQuery>,
    searchOr: string | null,
  ) => {
    let next = q
    if (f.clientId) {
      next = next.eq('client_id', f.clientId)
    }
    if (resolvedCategoryId) {
      next = next.eq('category_id', resolvedCategoryId)
    }
    if (mediaMatchingProjectIds) {
      next = next.in('id', mediaMatchingProjectIds)
    }
    if (f.projectType) {
      next = next.eq('project_type', f.projectType)
    }
    if (f.featured !== undefined) {
      next = next.eq('featured', f.featured)
    }
    if (searchOr) {
      next = next.or(searchOr)
    }

    if (f.sort === 'latest') {
      next = next.order('created_at', { ascending: false })
    } else if (f.sort === 'oldest') {
      next = next.order('created_at', { ascending: true })
    } else if (f.sort === 'featured') {
      next = next
        .order('featured', { ascending: false })
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: false })
    } else if (f.sort === 'custom') {
      next = next
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: false })
    } else {
      next = next
        .order(f.sortBy, { ascending: f.sortOrder === 'asc' })
        .order('created_at', { ascending: false })
    }

    return next.range(f.offset, f.offset + f.limit - 1)
  }

  let searchOrClause: string | null = null
  if (f.search) {
    const term = f.search.replace(/[*,%()\\.'"`:;]/g, ' ').trim()
    if (term) {
      const { data: matchedCategories } = await supabase
        .from('categories')
        .select('id')
        .eq('status', 'active')
        .or(`name.ilike.%${term}%,slug.ilike.%${term}%`)

      const matchedCategoryIds = (matchedCategories ?? []).map((c) => c.id)
      const baseOr = `title.ilike.%${term}%,client_name.ilike.%${term}%,description.ilike.%${term}%`
      searchOrClause =
        matchedCategoryIds.length > 0
          ? `${baseOr},category_id.in.(${matchedCategoryIds.join(',')})`
          : baseOr
    }
  }

  let { data, count, error } = await applyFiltersAndOrder(
    buildQuery(true),
    searchOrClause,
  )
  if (error?.code === '42703') {
    // Graceful fallback when migration 0008 (show_in_portfolio / client_id) is not applied yet
    const fallback = await applyFiltersAndOrder(buildQuery(false), searchOrClause)
    data = fallback.data
    count = fallback.count
    error = fallback.error
  }
  if (error) {
    throw mapSupabaseError(error, 'Failed to fetch published projects')
  }

  const items = ((data as unknown as ProjectJoinRow[] | null) ?? []).map((row) =>
    normalizeProjectRow(row),
  )
  const totalCount = count ?? items.length

  return {
    items,
    totalCount,
    hasMore: f.offset + items.length < totalCount,
    limit: f.limit,
    offset: f.offset,
  }
}

export async function listPublishedProjects(
  supabase: SupabaseClient<Database>,
  filters: ProjectFilterInput = {},
): Promise<ProjectWithRelations[]> {
  const res = await queryPublishedProjectsPaginated(supabase, filters)
  return res.items
}

export async function listFeaturedProjects(
  supabase: SupabaseClient<Database>,
  limit = 6,
): Promise<ProjectWithRelations[]> {
  return listPublishedProjects(supabase, {
    featured: true,
    sortBy: 'display_order',
    sortOrder: 'asc',
    limit,
    offset: 0,
  })
}

export async function getPublishedProjectBySlug(
  supabase: SupabaseClient<Database>,
  slug: string,
): Promise<ProjectWithRelations | null> {
  const parsedSlug = slugSchema.safeParse(slug)
  if (!parsedSlug.success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid project slug.')
  }

  const { data, error } = await supabase
    .from('projects')
    .select('*, categories(*), project_media(*)')
    .eq('slug', parsedSlug.data)
    .eq('status', 'published')
    .maybeSingle()

  if (error) {
    throw mapSupabaseError(error, 'Failed to load published project')
  }

  if (!data) return null
  return normalizeProjectRow(data as unknown as ProjectJoinRow)
}

export async function getProjectBySlugForAdminPreview(
  supabase: SupabaseClient<Database>,
  slug: string,
): Promise<ProjectWithRelations | null> {
  await requireAdmin(supabase)

  const parsedSlug = slugSchema.safeParse(slug)
  if (!parsedSlug.success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid project slug.')
  }

  const { data, error } = await supabase
    .from('projects')
    .select('*, categories(*), project_media(*)')
    .eq('slug', parsedSlug.data)
    .maybeSingle()

  if (error) {
    throw mapSupabaseError(error, 'Failed to load project preview')
  }

  if (!data) return null
  return normalizeProjectRow(data as unknown as ProjectJoinRow, true)
}

export async function getAdminDashboardMetrics(
  supabase: SupabaseClient<Database>,
): Promise<AdminDashboardMetrics> {
  await requireAdmin(supabase)

  const [{ data: projectRows, error: projErr }, { data: categoryRows, error: catErr }] =
    await Promise.all([
      supabase.from('projects').select('id, status, featured'),
      supabase.from('categories').select('id, status'),
    ])

  if (projErr) {
    throw mapSupabaseError(projErr, 'Failed to compute project metrics')
  }
  if (catErr) {
    throw mapSupabaseError(catErr, 'Failed to compute category metrics')
  }

  const projects = projectRows ?? []
  const categories = categoryRows ?? []

  return {
    totalProjects: projects.length,
    publishedProjects: projects.filter((p) => p.status === 'published').length,
    draftProjects: projects.filter((p) => p.status === 'draft').length,
    archivedProjects: projects.filter((p) => p.status === 'archived').length,
    featuredProjects: projects.filter((p) => p.featured).length,
    totalCategories: categories.length,
    activeCategories: categories.filter((c) => c.status === 'active').length,
  }
}

export async function listAllProjects(
  supabase: SupabaseClient<Database>,
  filters: ProjectFilterInput = {},
): Promise<ProjectWithRelations[]> {
  await requireAdmin(supabase)

  const parsed = projectFilterSchema.safeParse(filters)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid project filter parameters.',
      parsed.error.issues,
    )
  }

  const f = parsed.data
  let query = supabase
    .from('projects')
    .select('*, categories(*), project_media(*)')

  if (f.status) {
    query = query.eq('status', f.status)
  }
  if (f.categoryId) {
    query = query.eq('category_id', f.categoryId)
  }
  if (f.projectType) {
    query = query.eq('project_type', f.projectType)
  }
  if (f.featured !== undefined) {
    query = query.eq('featured', f.featured)
  }
  if (f.search) {
    const term = f.search.replace(/[*,%()\\.'"`:;]/g, ' ').trim()
    if (term) {
      query = query.or(
        `title.ilike.%${term}%,client_name.ilike.%${term}%,slug.ilike.%${term}%,description.ilike.%${term}%`,
      )
    }
  }

  query = query
    .order(f.sortBy, { ascending: f.sortOrder === 'asc' })
    .order('created_at', { ascending: false })
    .range(f.offset, f.offset + f.limit - 1)

  const { data, error } = await query
  if (error) {
    throw mapSupabaseError(error, 'Failed to fetch projects')
  }

  return ((data as unknown as ProjectJoinRow[] | null) ?? []).map((row) =>
    normalizeProjectRow(row, true),
  )
}

export async function getProjectById(
  supabase: SupabaseClient<Database>,
  id: string,
): Promise<ProjectWithRelations | null> {
  await requireAdmin(supabase)

  const idCheck = uuidSchema.safeParse(id)
  if (!idCheck.success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid project ID.')
  }

  const { data, error } = await supabase
    .from('projects')
    .select('*, categories(*), project_media(*)')
    .eq('id', idCheck.data)
    .maybeSingle()

  if (error) {
    throw mapSupabaseError(error, 'Failed to fetch project')
  }

  if (!data) return null
  return normalizeProjectRow(data as unknown as ProjectJoinRow, true)
}

export async function createProject(
  supabase: SupabaseClient<Database>,
  input: CreateProjectInput,
): Promise<Project> {
  await requireAdmin(supabase)

  const parsed = createProjectSchema.safeParse(input)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid project data.',
      parsed.error.issues,
    )
  }

  const generatedSlug = parsed.data.slug ?? slugify(parsed.data.title)
  const slugCheck = slugSchema.safeParse(generatedSlug)
  if (!slugCheck.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      'Could not derive a valid slug from project title.',
    )
  }

  const { data, error } = await supabase
    .from('projects')
    .insert({
      title: parsed.data.title,
      slug: slugCheck.data,
      description: parsed.data.description ?? null,
      client_name: parsed.data.client_name ?? null,
      client_id: parsed.data.client_id ?? null,
      category_id: parsed.data.category_id ?? null,
      project_type: parsed.data.project_type ?? null,
      thumbnail_url: parsed.data.thumbnail_url ?? null,
      seo_title: parsed.data.seo_title ?? null,
      seo_description: parsed.data.seo_description ?? null,
      og_image_url: parsed.data.og_image_url ?? null,
      show_in_portfolio: parsed.data.show_in_portfolio,
      show_in_client_showcase: parsed.data.show_in_client_showcase,
      featured: parsed.data.featured,
      display_order: parsed.data.display_order,
      status: parsed.data.status,
    })
    .select('*')
    .single()

  if (error) {
    throw mapSupabaseError(error, 'Failed to create project')
  }

  return data
}

export async function updateProject(
  supabase: SupabaseClient<Database>,
  id: string,
  input: UpdateProjectInput,
): Promise<Project> {
  await requireAdmin(supabase)

  const idCheck = uuidSchema.safeParse(id)
  if (!idCheck.success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid project ID.')
  }

  const parsed = updateProjectSchema.safeParse(input)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid project update payload.',
      parsed.error.issues,
    )
  }

  const d = parsed.data
  const { data, error } = await supabase
    .from('projects')
    .update({
      ...(d.title !== undefined ? { title: d.title } : {}),
      ...(d.slug !== undefined ? { slug: d.slug } : {}),
      ...(d.description !== undefined ? { description: d.description } : {}),
      ...(d.client_name !== undefined ? { client_name: d.client_name } : {}),
      ...(d.client_id !== undefined ? { client_id: d.client_id } : {}),
      ...(d.category_id !== undefined ? { category_id: d.category_id } : {}),
      ...(d.project_type !== undefined ? { project_type: d.project_type } : {}),
      ...(d.thumbnail_url !== undefined ? { thumbnail_url: d.thumbnail_url } : {}),
      ...(d.seo_title !== undefined ? { seo_title: d.seo_title } : {}),
      ...(d.seo_description !== undefined
        ? { seo_description: d.seo_description }
        : {}),
      ...(d.og_image_url !== undefined ? { og_image_url: d.og_image_url } : {}),
      ...(d.show_in_portfolio !== undefined
        ? { show_in_portfolio: d.show_in_portfolio }
        : {}),
      ...(d.show_in_client_showcase !== undefined
        ? { show_in_client_showcase: d.show_in_client_showcase }
        : {}),
      ...(d.featured !== undefined ? { featured: d.featured } : {}),
      ...(d.display_order !== undefined ? { display_order: d.display_order } : {}),
      ...(d.status !== undefined ? { status: d.status } : {}),
    })
    .eq('id', id)
    .select('*')
    .single()

  if (error) {
    throw mapSupabaseError(error, 'Failed to update project')
  }

  return data
}

export async function reorderProjects(
  supabase: SupabaseClient<Database>,
  orderedIds: string[],
): Promise<void> {
  await requireAdmin(supabase)

  const parsed = reorderIdsSchema.safeParse(orderedIds)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid project reorder payload.',
      parsed.error.issues,
    )
  }

  for (let index = 0; index < parsed.data.length; index += 1) {
    const projectId = parsed.data[index]
    const { error } = await supabase
      .from('projects')
      .update({ display_order: index })
      .eq('id', projectId)

    if (error) {
      throw mapSupabaseError(error, 'Failed to reorder projects')
    }
  }
}

export async function deleteProject(
  supabase: SupabaseClient<Database>,
  id: string,
): Promise<void> {
  await requireAdmin(supabase)

  const idCheck = uuidSchema.safeParse(id)
  if (!idCheck.success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid project ID.')
  }

  const { error } = await supabase.from('projects').delete().eq('id', idCheck.data)
  if (error) {
    throw mapSupabaseError(error, 'Failed to delete project')
  }
}

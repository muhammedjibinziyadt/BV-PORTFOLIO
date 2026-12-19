import crypto from 'node:crypto'
import type {
  Category,
  Client,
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
import { PORTFOLIO_IMAGES_BUCKET } from '@/lib/media/imageStorage'
import { slugify } from '@/utils/slug'
import { getMongoDb } from '@/lib/mongodb'
import { deleteGridFSPaths } from '@/lib/mongodb/gridfs'
import { requireAdmin } from './auth.service'
import { mapMongoError, ServiceError } from './errors'

export interface AdminDashboardMetrics {
  totalProjects: number
  publishedProjects: number
  draftProjects: number
  archivedProjects: number
  featuredProjects: number
  totalCategories: number
  activeCategories: number
}

export interface PaginatedProjectsResult {
  items: ProjectWithRelations[]
  totalCount: number
  hasMore: boolean
  limit: number
  offset: number
}

function hydrateProjects(
  projects: Project[],
  categories: Category[],
  mediaRows: ProjectMedia[],
  includeDraftMedia = false,
  clients: Client[] = [],
): ProjectWithRelations[] {
  const catMap = new Map(categories.map((c) => [c.id, c]))
  const clientById = new Map(clients.map((c) => [c.id, c]))
  const clientByName = new Map(
    clients.map((c) => [c.name.trim().toLowerCase(), c]),
  )
  const mediaByProject = new Map<string, ProjectMedia[]>()

  for (const m of mediaRows) {
    if (!includeDraftMedia && (m.status === 'draft' || m.show_in_portfolio === false)) {
      continue
    }
    const list = mediaByProject.get(m.project_id) ?? []
    list.push(m)
    mediaByProject.set(m.project_id, list)
  }

  return projects.map((project) => {
    const resolvedClient =
      (project.client_id ? clientById.get(project.client_id) : undefined) ??
      (project.client_name
        ? clientByName.get(project.client_name.trim().toLowerCase())
        : undefined) ??
      null
    return {
      ...project,
      category: project.category_id ? catMap.get(project.category_id) ?? null : null,
      client: resolvedClient,
      media: (mediaByProject.get(project.id) ?? []).sort(
        (a, b) => a.display_order - b.display_order,
      ),
    }
  })
}

export async function queryPublishedProjectsPaginated(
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

  try {
    const db = await getMongoDb()

    let resolvedCategoryId = f.categoryId
    if (!resolvedCategoryId && f.categorySlug) {
      const cat = await db
        .collection<Category>('categories')
        .findOne(
          { slug: f.categorySlug, status: 'active' },
          { projection: { _id: 0, id: 1 } },
        )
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

    let mediaMatchingProjectIds: string[] | null = null
    if (f.mediaType && f.mediaType !== 'all') {
      const mediaFilter: Record<string, unknown> = {
        status: 'published',
        show_in_portfolio: true,
      }

      if (f.mediaType === 'images') {
        mediaFilter.media_type = 'image'
      } else if (f.mediaType === 'videos') {
        mediaFilter.media_type = 'video'
      } else if (f.mediaType === 'youtube') {
        mediaFilter.media_type = 'video'
        mediaFilter.embed_provider = { $in: ['youtube', 'youtube_short'] }
      } else {
        mediaFilter.media_type = 'video'
        mediaFilter.embed_provider = f.mediaType
      }

      const mediaRows = await db
        .collection<ProjectMedia>('project_media')
        .find(mediaFilter, { projection: { _id: 0, project_id: 1 } })
        .toArray()

      mediaMatchingProjectIds = Array.from(
        new Set(mediaRows.map((row) => row.project_id)),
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

    const query: Record<string, unknown> = {
      status: 'published',
      show_in_portfolio: true,
    }

    if (f.clientId) query.client_id = f.clientId
    if (resolvedCategoryId) query.category_id = resolvedCategoryId
    if (mediaMatchingProjectIds) {
      query.id = { $in: mediaMatchingProjectIds }
    }
    if (f.projectType) query.project_type = f.projectType
    if (f.featured !== undefined) query.featured = f.featured

    if (f.search) {
      const term = f.search.replace(/[*,%()\\.'"`:;]/g, ' ').trim()
      if (term) {
        const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        const regex = { $regex: escaped, $options: 'i' }

        const matchedCategories = await db
          .collection<Category>('categories')
          .find(
            {
              status: 'active',
              $or: [{ name: regex }, { slug: regex }],
            },
            { projection: { _id: 0, id: 1 } },
          )
          .toArray()

        const matchedCategoryIds = matchedCategories.map((c) => c.id)
        const orClauses: Record<string, unknown>[] = [
          { title: regex },
          { client_name: regex },
          { description: regex },
        ]
        if (matchedCategoryIds.length > 0) {
          orClauses.push({ category_id: { $in: matchedCategoryIds } })
        }
        query.$or = orClauses
      }
    }

    let sortSpec: Record<string, 1 | -1>
    if (f.sort === 'latest') {
      sortSpec = { created_at: -1 }
    } else if (f.sort === 'oldest') {
      sortSpec = { created_at: 1 }
    } else if (f.sort === 'featured') {
      sortSpec = { featured: -1, display_order: 1, created_at: -1 }
    } else if (f.sort === 'custom') {
      sortSpec = { display_order: 1, created_at: -1 }
    } else {
      sortSpec = { [f.sortBy]: f.sortOrder === 'asc' ? 1 : -1, created_at: -1 }
    }

    const [totalCount, projects, categories, clients] = await Promise.all([
      db.collection<Project>('projects').countDocuments(query),
      db
        .collection<Project>('projects')
        .find(query, { projection: { _id: 0 } })
        .sort(sortSpec)
        .skip(f.offset)
        .limit(f.limit)
        .toArray(),
      db
        .collection<Category>('categories')
        .find({}, { projection: { _id: 0 } })
        .toArray(),
      db
        .collection<Client>('clients')
        .find({ status: 'active' }, { projection: { _id: 0 } })
        .toArray(),
    ])

    const projIds = projects.map((p) => p.id)
    const mediaRows =
      projIds.length > 0
        ? await db
            .collection<ProjectMedia>('project_media')
            .find({ project_id: { $in: projIds } }, { projection: { _id: 0 } })
            .toArray()
        : []

    const items = hydrateProjects(projects, categories, mediaRows, false, clients)

    return {
      items,
      totalCount,
      hasMore: f.offset + items.length < totalCount,
      limit: f.limit,
      offset: f.offset,
    }
  } catch (err) {
    throw mapMongoError(err, 'Failed to fetch published projects')
  }
}

export async function listPublishedProjects(
  filters: ProjectFilterInput = {},
): Promise<ProjectWithRelations[]> {
  const res = await queryPublishedProjectsPaginated(filters)
  return res.items
}

export async function listFeaturedProjects(
  limit = 6,
): Promise<ProjectWithRelations[]> {
  return listPublishedProjects({
    featured: true,
    sortBy: 'display_order',
    sortOrder: 'asc',
    limit,
    offset: 0,
  })
}

export async function getPublishedProjectBySlug(
  slug: string,
): Promise<ProjectWithRelations | null> {
  const parsedSlug = slugSchema.safeParse(slug)
  if (!parsedSlug.success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid project slug.')
  }

  try {
    const db = await getMongoDb()
    const project = await db
      .collection<Project>('projects')
      .findOne(
        { slug: parsedSlug.data, status: 'published' },
        { projection: { _id: 0 } },
      )
    if (!project) return null

    const [categories, mediaRows] = await Promise.all([
      project.category_id
        ? db
            .collection<Category>('categories')
            .find({ id: project.category_id }, { projection: { _id: 0 } })
            .toArray()
        : Promise.resolve([]),
      db
        .collection<ProjectMedia>('project_media')
        .find({ project_id: project.id }, { projection: { _id: 0 } })
        .toArray(),
    ])

    return hydrateProjects([project], categories, mediaRows, false)[0] ?? null
  } catch (err) {
    throw mapMongoError(err, 'Failed to load published project')
  }
}

export async function getProjectBySlugForAdminPreview(
  slug: string,
): Promise<ProjectWithRelations | null> {
  await requireAdmin()

  const parsedSlug = slugSchema.safeParse(slug)
  if (!parsedSlug.success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid project slug.')
  }

  try {
    const db = await getMongoDb()
    const project = await db
      .collection<Project>('projects')
      .findOne({ slug: parsedSlug.data }, { projection: { _id: 0 } })
    if (!project) return null

    const [categories, mediaRows] = await Promise.all([
      project.category_id
        ? db
            .collection<Category>('categories')
            .find({ id: project.category_id }, { projection: { _id: 0 } })
            .toArray()
        : Promise.resolve([]),
      db
        .collection<ProjectMedia>('project_media')
        .find({ project_id: project.id }, { projection: { _id: 0 } })
        .toArray(),
    ])

    return hydrateProjects([project], categories, mediaRows, true)[0] ?? null
  } catch (err) {
    throw mapMongoError(err, 'Failed to load project preview')
  }
}

export async function getAdminDashboardMetrics(): Promise<AdminDashboardMetrics> {
  await requireAdmin()

  try {
    const db = await getMongoDb()
    const [projects, categories] = await Promise.all([
      db
        .collection<Project>('projects')
        .find({}, { projection: { _id: 0, id: 1, status: 1, featured: 1 } })
        .toArray(),
      db
        .collection<Category>('categories')
        .find({}, { projection: { _id: 0, id: 1, status: 1 } })
        .toArray(),
    ])

    return {
      totalProjects: projects.length,
      publishedProjects: projects.filter((p) => p.status === 'published').length,
      draftProjects: projects.filter((p) => p.status === 'draft').length,
      archivedProjects: projects.filter((p) => p.status === 'archived').length,
      featuredProjects: projects.filter((p) => p.featured).length,
      totalCategories: categories.length,
      activeCategories: categories.filter((c) => c.status === 'active').length,
    }
  } catch (err) {
    throw mapMongoError(err, 'Failed to compute dashboard metrics')
  }
}

export async function listAllProjects(
  filters: ProjectFilterInput = {},
): Promise<ProjectWithRelations[]> {
  await requireAdmin()

  const parsed = projectFilterSchema.safeParse(filters)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid project filter parameters.',
      parsed.error.issues,
    )
  }

  const f = parsed.data

  try {
    const db = await getMongoDb()
    const query: Record<string, unknown> = {}

    if (f.status) query.status = f.status
    if (f.categoryId) query.category_id = f.categoryId
    if (f.projectType) query.project_type = f.projectType
    if (f.featured !== undefined) query.featured = f.featured

    if (f.search) {
      const term = f.search.replace(/[*,%()\\.'"`:;]/g, ' ').trim()
      if (term) {
        const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        const regex = { $regex: escaped, $options: 'i' }
        query.$or = [
          { title: regex },
          { client_name: regex },
          { slug: regex },
          { description: regex },
        ]
      }
    }

    const [projects, categories, mediaRows] = await Promise.all([
      db
        .collection<Project>('projects')
        .find(query, { projection: { _id: 0 } })
        .sort({ [f.sortBy]: f.sortOrder === 'asc' ? 1 : -1, created_at: -1 })
        .skip(f.offset)
        .limit(f.limit)
        .toArray(),
      db
        .collection<Category>('categories')
        .find({}, { projection: { _id: 0 } })
        .toArray(),
      db
        .collection<ProjectMedia>('project_media')
        .find({}, { projection: { _id: 0 } })
        .toArray(),
    ])

    return hydrateProjects(projects, categories, mediaRows, true)
  } catch (err) {
    throw mapMongoError(err, 'Failed to fetch projects')
  }
}

export async function getProjectById(
  id: string,
): Promise<ProjectWithRelations | null> {
  await requireAdmin()

  const idCheck = uuidSchema.safeParse(id)
  if (!idCheck.success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid project ID.')
  }

  try {
    const db = await getMongoDb()
    const project = await db
      .collection<Project>('projects')
      .findOne({ id: idCheck.data }, { projection: { _id: 0 } })
    if (!project) return null

    const [categories, mediaRows] = await Promise.all([
      project.category_id
        ? db
            .collection<Category>('categories')
            .find({ id: project.category_id }, { projection: { _id: 0 } })
            .toArray()
        : Promise.resolve([]),
      db
        .collection<ProjectMedia>('project_media')
        .find({ project_id: project.id }, { projection: { _id: 0 } })
        .toArray(),
    ])

    return hydrateProjects([project], categories, mediaRows, true)[0] ?? null
  } catch (err) {
    throw mapMongoError(err, 'Failed to fetch project')
  }
}

export async function createProject(
  input: CreateProjectInput,
): Promise<Project> {
  await requireAdmin()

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

  const now = new Date().toISOString()
  const doc: Project = {
    id: crypto.randomUUID(),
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
    created_at: now,
    updated_at: now,
  }

  try {
    const db = await getMongoDb()
    await db.collection<Project>('projects').insertOne({ ...doc })
    return doc
  } catch (err) {
    throw mapMongoError(err, 'Failed to create project')
  }
}

export async function updateProject(
  id: string,
  input: UpdateProjectInput,
): Promise<Project> {
  await requireAdmin()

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
  const updates: Partial<Project> = {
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
    ...(d.display_order !== undefined
      ? { display_order: d.display_order }
      : {}),
    ...(d.status !== undefined ? { status: d.status } : {}),
    updated_at: new Date().toISOString(),
  }

  try {
    const db = await getMongoDb()
    const updated = await db
      .collection<Project>('projects')
      .findOneAndUpdate(
        { id },
        { $set: updates },
        { returnDocument: 'after', projection: { _id: 0 } },
      )
    if (!updated) {
      throw new ServiceError('NOT_FOUND', 'Project not found.')
    }
    return updated
  } catch (err) {
    throw mapMongoError(err, 'Failed to update project')
  }
}

export async function reorderProjects(orderedIds: string[]): Promise<void> {
  await requireAdmin()

  const parsed = reorderIdsSchema.safeParse(orderedIds)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid project reorder payload.',
      parsed.error.issues,
    )
  }

  try {
    const db = await getMongoDb()
    const now = new Date().toISOString()
    await Promise.all(
      parsed.data.map((projectId, index) =>
        db
          .collection<Project>('projects')
          .updateOne(
            { id: projectId },
            { $set: { display_order: index, updated_at: now } },
          ),
      ),
    )
  } catch (err) {
    throw mapMongoError(err, 'Failed to reorder projects')
  }
}

export async function deleteProject(id: string): Promise<void> {
  await requireAdmin()

  const idCheck = uuidSchema.safeParse(id)
  if (!idCheck.success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid project ID.')
  }

  try {
    const db = await getMongoDb()
    const childMedia = await db
      .collection<ProjectMedia>('project_media')
      .find(
        { project_id: idCheck.data },
        { projection: { _id: 0, storage_path: 1 } },
      )
      .toArray()

    const storagePaths = childMedia.map((m) => m.storage_path)
    await deleteGridFSPaths(db, PORTFOLIO_IMAGES_BUCKET, storagePaths).catch(
      () => undefined,
    )
    await db
      .collection<ProjectMedia>('project_media')
      .deleteMany({ project_id: idCheck.data })

    const res = await db
      .collection<Project>('projects')
      .deleteOne({ id: idCheck.data })
    if (res.deletedCount === 0) {
      throw new ServiceError('NOT_FOUND', 'Project not found.')
    }
  } catch (err) {
    throw mapMongoError(err, 'Failed to delete project')
  }
}

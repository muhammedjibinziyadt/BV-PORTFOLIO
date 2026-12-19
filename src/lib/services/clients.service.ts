import crypto from 'node:crypto'
import type {
  Category,
  Client,
  ClientWithStats,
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
import { getMongoDb } from '@/lib/mongodb'
import { requireAdmin } from './auth.service'
import { mapMongoError, ServiceError } from './errors'
import type { ProjectMediaWithProject } from './media.service'

export interface PublicClientPortfolioResult {
  client: Client
  projects: ProjectWithRelations[]
  mediaItems: ProjectMediaWithProject[]
  featuredVideos: ProjectMediaWithProject[]
  categories: Category[]
}

export function isClientSchemaMissingError(_err: unknown): boolean {
  return false
}

export async function listPublicClientsWithStats(): Promise<ClientWithStats[]> {
  try {
    const db = await getMongoDb()
    const [clients, projectRows, mediaRows, categoryRows] = await Promise.all([
      db
        .collection<Client>('clients')
        .find({ status: 'active' }, { projection: { _id: 0 } })
        .sort({ display_order: 1, name: 1 })
        .toArray(),
      db
        .collection<Project>('projects')
        .find(
          { status: 'published', show_in_client_showcase: true },
          {
            projection: {
              _id: 0,
              id: 1,
              client_id: 1,
              client_name: 1,
              thumbnail_url: 1,
              category_id: 1,
            },
          },
        )
        .toArray(),
      db
        .collection<ProjectMedia>('project_media')
        .find(
          { status: 'published', show_in_client_showcase: true },
          {
            projection: {
              _id: 0,
              id: 1,
              project_id: 1,
              client_id: 1,
              media_type: 1,
              media_url: 1,
              thumbnail_url: 1,
              show_in_featured_works: 1,
              category_id: 1,
            },
          },
        )
        .toArray(),
      db
        .collection<Category>('categories')
        .find({}, { projection: { _id: 0 } })
        .toArray(),
    ])

    const publishedProjectIds = new Set(projectRows.map((p) => p.id))
    const projectClientMap = new Map(projectRows.map((p) => [p.id, p.client_id]))
    const catMap = new Map(categoryRows.map((c) => [c.id, c]))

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
          publishedProjectIds.has(m.project_id) &&
          (m.client_id === client.id ||
            projectClientMap.get(m.project_id) === client.id ||
            clientProjectIds.has(m.project_id)),
      )

      const categorySet = new Set<string>(client.work_categories ?? [])
      for (const p of clientProjects) {
        const cat = p.category_id ? catMap.get(p.category_id) : null
        if (cat?.name) categorySet.add(cat.name)
      }
      for (const m of clientMedia) {
        const cat = m.category_id ? catMap.get(m.category_id) : null
        if (cat?.name) categorySet.add(cat.name)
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
  } catch (err) {
    throw mapMongoError(err, 'Failed to load clients')
  }
}

export async function listFeaturedClientVideos(
  limit = 16,
  clientId?: string,
): Promise<ProjectMediaWithProject[]> {
  try {
    const db = await getMongoDb()
    const filter: Record<string, unknown> = {
      media_type: 'video',
      status: 'published',
      show_in_featured_works: true,
    }
    if (clientId) {
      filter.client_id = clientId
    }

    const [mediaRows, projectRows, categoryRows, clientRows] = await Promise.all([
      db
        .collection<ProjectMedia>('project_media')
        .find(filter, { projection: { _id: 0 } })
        .sort({ display_order: 1, created_at: -1 })
        .toArray(),
      db
        .collection<Project>('projects')
        .find(
          { status: 'published' },
          { projection: { _id: 0, id: 1, title: 1, slug: 1, status: 1 } },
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
        const resolvedClient = media.client_id
          ? clientMap.get(media.client_id) ?? null
          : null
        return {
          ...media,
          project: p
            ? {
                id: p.id,
                title: p.title,
                slug: p.slug,
                status: p.status,
              }
            : null,
          category: media.category_id
            ? categoryMap.get(media.category_id) ?? null
            : null,
          client: resolvedClient,
        }
      })
  } catch {
    return []
  }
}

export async function getPublicClientPortfolio(
  slug: string,
): Promise<PublicClientPortfolioResult | null> {
  const parsedSlug = slugSchema.safeParse(slug)
  if (!parsedSlug.success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid client slug.')
  }

  try {
    const db = await getMongoDb()
    const client = await db
      .collection<Client>('clients')
      .findOne(
        { slug: parsedSlug.data, status: 'active' },
        { projection: { _id: 0 } },
      )

    if (!client) return null

    const [allPublishedProjects, allPublishedMedia, categories] =
      await Promise.all([
        db
          .collection<Project>('projects')
          .find(
            { status: 'published', show_in_client_showcase: true },
            { projection: { _id: 0 } },
          )
          .sort({ display_order: 1, created_at: -1 })
          .toArray(),
        db
          .collection<ProjectMedia>('project_media')
          .find(
            { status: 'published', show_in_client_showcase: true },
            { projection: { _id: 0 } },
          )
          .sort({ display_order: 1, created_at: -1 })
          .toArray(),
        db
          .collection<Category>('categories')
          .find({ status: 'active' }, { projection: { _id: 0 } })
          .sort({ display_order: 1 })
          .toArray(),
      ])

    const lowerClientName = client.name.trim().toLowerCase()
    const clientProjectsRaw = allPublishedProjects.filter(
      (p) =>
        p.client_id === client.id ||
        (!p.client_id && p.client_name?.trim().toLowerCase() === lowerClientName),
    )

    const catMap = new Map(categories.map((c) => [c.id, c]))
    const projectMap = new Map(allPublishedProjects.map((p) => [p.id, p]))
    const clientProjectIds = new Set(clientProjectsRaw.map((p) => p.id))

    const projects: ProjectWithRelations[] = clientProjectsRaw.map((proj) => ({
      ...proj,
      category: proj.category_id ? catMap.get(proj.category_id) ?? null : null,
      media: allPublishedMedia
        .filter((m) => m.project_id === proj.id)
        .sort((a, b) => a.display_order - b.display_order),
    }))

    const mediaItems: ProjectMediaWithProject[] = allPublishedMedia
      .filter((m) =>
        m.client_id
          ? m.client_id === client.id
          : projectMap.has(m.project_id) && clientProjectIds.has(m.project_id),
      )
      .map((media) => {
        const p = projectMap.get(media.project_id) ?? null
        return {
          ...media,
          project: p
            ? {
                id: p.id,
                title: p.title,
                slug: p.slug,
                status: p.status,
              }
            : null,
          category: media.category_id ? catMap.get(media.category_id) ?? null : null,
          client: {
            id: client.id,
            name: client.name,
            slug: client.slug,
            logo_url: client.logo_url,
          },
        }
      })

    const featuredVideos = mediaItems.filter(
      (m) => m.media_type === 'video' && m.show_in_featured_works,
    )

    return {
      client,
      projects,
      mediaItems,
      featuredVideos,
      categories,
    }
  } catch (err) {
    throw mapMongoError(err, 'Failed to load client portfolio')
  }
}

export async function listAllClientsAdmin(): Promise<ClientWithStats[]> {
  await requireAdmin()

  try {
    const db = await getMongoDb()
    const [clients, projectRows, mediaRows, categoryRows] = await Promise.all([
      db
        .collection<Client>('clients')
        .find({}, { projection: { _id: 0 } })
        .sort({ display_order: 1, name: 1 })
        .toArray(),
      db
        .collection<Project>('projects')
        .find(
          {},
          {
            projection: {
              _id: 0,
              id: 1,
              client_id: 1,
              client_name: 1,
              thumbnail_url: 1,
              status: 1,
              category_id: 1,
            },
          },
        )
        .toArray(),
      db
        .collection<ProjectMedia>('project_media')
        .find(
          {},
          {
            projection: {
              _id: 0,
              id: 1,
              project_id: 1,
              client_id: 1,
              media_type: 1,
              media_url: 1,
              thumbnail_url: 1,
              status: 1,
              show_in_featured_works: 1,
              category_id: 1,
            },
          },
        )
        .toArray(),
      db
        .collection<Category>('categories')
        .find({}, { projection: { _id: 0 } })
        .toArray(),
    ])

    const catMap = new Map(categoryRows.map((c) => [c.id, c]))

    return clients.map((client) => {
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
        const cat = p.category_id ? catMap.get(p.category_id) : null
        if (cat?.name) catSet.add(cat.name)
      }
      for (const m of clientMedia) {
        const cat = m.category_id ? catMap.get(m.category_id) : null
        if (cat?.name) catSet.add(cat.name)
      }

      return {
        ...client,
        published_projects_count: clientProjects.filter(
          (p) => p.status === 'published',
        ).length,
        published_media_count: clientMedia.filter(
          (m) => m.status === 'published',
        ).length,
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
  } catch (err) {
    throw mapMongoError(err, 'Failed to load admin clients')
  }
}

export async function listClientMediaAdmin(): Promise<ProjectMediaWithProject[]> {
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
          { projection: { _id: 0, id: 1, title: 1, slug: 1, status: 1 } },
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

    return mediaRows.map((media) => {
      const p = projectMap.get(media.project_id) ?? null
      return {
        ...media,
        project: p
          ? { id: p.id, title: p.title, slug: p.slug, status: p.status }
          : null,
        category: media.category_id ? categoryMap.get(media.category_id) ?? null : null,
        client: media.client_id ? clientMap.get(media.client_id) ?? null : null,
      }
    })
  } catch (err) {
    throw mapMongoError(err, 'Failed to load client works media')
  }
}

export async function createClientAdmin(
  input: CreateClientInput,
): Promise<Client> {
  await requireAdmin()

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

  const now = new Date().toISOString()
  const doc: Client = {
    id: crypto.randomUUID(),
    name: sanitizeTextMetadata(parsed.data.name) ?? parsed.data.name,
    slug: slugCheck.data,
    logo_url: parsed.data.logo_url ?? null,
    short_description: sanitizeTextMetadata(parsed.data.short_description),
    industry: sanitizeTextMetadata(parsed.data.industry),
    work_categories: parsed.data.work_categories ?? [],
    featured: parsed.data.featured,
    display_order: parsed.data.display_order,
    status: parsed.data.status,
    created_at: now,
    updated_at: now,
  }

  try {
    const db = await getMongoDb()
    await db.collection<Client>('clients').insertOne({ ...doc })
    return doc
  } catch (err) {
    throw mapMongoError(err, 'Failed to create client')
  }
}

export async function updateClientAdmin(
  id: string,
  input: UpdateClientInput,
): Promise<Client> {
  await requireAdmin()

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
  const updates: Partial<Client> = {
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
    ...(d.display_order !== undefined
      ? { display_order: d.display_order }
      : {}),
    ...(d.status !== undefined ? { status: d.status } : {}),
    updated_at: new Date().toISOString(),
  }

  try {
    const db = await getMongoDb()
    const updated = await db
      .collection<Client>('clients')
      .findOneAndUpdate(
        { id },
        { $set: updates },
        { returnDocument: 'after', projection: { _id: 0 } },
      )
    if (!updated) {
      throw new ServiceError('NOT_FOUND', 'Client record not found.')
    }
    return updated
  } catch (err) {
    throw mapMongoError(err, 'Failed to update client')
  }
}

export async function ensureClientShowcaseProject(
  clientId: string,
  categoryId?: string | null,
): Promise<Project> {
  await requireAdmin()

  if (!uuidSchema.safeParse(clientId).success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid client ID.')
  }

  try {
    const db = await getMongoDb()
    const client = await db
      .collection<Client>('clients')
      .findOne({ id: clientId }, { projection: { _id: 0 } })

    if (!client) {
      throw new ServiceError('NOT_FOUND', 'Client record not found.')
    }

    const existingProject = await db
      .collection<Project>('projects')
      .findOne(
        { client_id: client.id },
        {
          projection: { _id: 0 },
          sort: { status: -1, display_order: 1 },
        },
      )

    if (existingProject) {
      return existingProject
    }

    const baseSlug = slugify(`${client.slug}-works`) || `client-${client.slug}`
    const slugConflict = await db
      .collection<Project>('projects')
      .findOne({ slug: baseSlug }, { projection: { _id: 0, id: 1 } })

    const finalSlug = slugConflict
      ? `${baseSlug}-${Date.now().toString(36)}`
      : baseSlug

    const now = new Date().toISOString()
    const doc: Project = {
      id: crypto.randomUUID(),
      title: `${client.name} Creative Works`,
      slug: finalSlug,
      description:
        client.short_description ?? `Creative deliverables for ${client.name}.`,
      client_name: client.name,
      client_id: client.id,
      category_id: categoryId ?? null,
      project_type: client.industry ?? 'Client Showcase',
      thumbnail_url: null,
      seo_title: null,
      seo_description: null,
      og_image_url: null,
      show_in_portfolio: true,
      show_in_client_showcase: true,
      featured: false,
      display_order: client.display_order,
      status: 'published',
      created_at: now,
      updated_at: now,
    }

    await db.collection<Project>('projects').insertOne({ ...doc })
    return doc
  } catch (err) {
    throw mapMongoError(err, 'Failed to initialize client showcase project')
  }
}

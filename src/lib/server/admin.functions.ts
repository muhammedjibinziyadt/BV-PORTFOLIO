'use server'

import { revalidatePath, unstable_cache, updateTag } from 'next/cache'
import { cache } from 'react'
import { z } from 'zod'
import type {
  AdminActivityLog,
  AdminProfile,
  Category,
  CategoryWithProjectCount,
  Client,
  ClientWithStats,
  HeroVideo,
  Project,
  ProjectMedia,
  ProjectWithRelations,
  SiteSettings,
} from '@/types/database'
import {
  getAdminSessionCookie,
  getMongoDb,
  isMongoConfigured,
} from '@/lib/mongodb'
import {
  addProjectImageMedia,
  addProjectVideoEmbed,
  createCategory,
  createClientAdmin,
  createHeroVideoAdmin,
  createProject,
  DEFAULT_SITE_SETTINGS,
  deleteCategory,
  deleteHeroVideoAdmin,
  deleteProject,
  deleteProjectMedia,
  ensureClientShowcaseProject,
  getAdminDashboardMetrics,
  getCurrentAdminSession,
  getHeroVideoSettings,
  getProjectById,
  getSiteSettings,
  listAllCategories,
  listAllCategoriesWithCounts,
  listAllClientsAdmin,
  listAllHeroVideosAdmin,
  listAllMediaLibrary,
  listAllProjects,
  listClientMediaAdmin,
  listRecentAdminActivity,
  listVideoMediaLibrary,
  logAdminActivity,
  reorderCategories,
  reorderHeroVideosAdmin,
  reorderProjectMedia,
  reorderProjects,
  replaceProjectImageMediaRecord,
  requireAdmin,
  signInAdmin,
  signOutAdmin,
  updateCategory,
  updateClientAdmin,
  updateHeroVideoAdmin,
  updateHeroVideoSettingsAdmin,
  updateProject,
  updateProjectMedia,
  updateSiteSettings,
  type AdminDashboardMetrics,
  type ProjectMediaWithProject,
} from '@/lib/services'
import { parseVideoEmbedUrl, type ParsedVideoEmbed } from '@/lib/media/videoEmbed'
import {
  adminSignInSchema,
  createCategorySchema,
  createClientSchema,
  createHeroVideoSchema,
  createImageMediaSchema,
  createProjectSchema,
  createVideoMediaSchema,
  heroVideoSettingsSchema,
  reorderIdsSchema,
  safeHttpUrlSchema,
  updateCategorySchema,
  updateClientSchema,
  updateHeroVideoSchema,
  updateMediaSchema,
  updateProjectSchema,
  updateSiteSettingsSchema,
} from '@/lib/schemas'
import type { ActionResult } from './actionClient'

export interface AdminRecentUploadItem {
  id: string
  title: string
  kind: 'hero_video' | 'video' | 'image'
  thumbnailUrl: string | null
  clientName: string | null
  status: 'published' | 'draft' | 'active' | 'inactive'
  href: string
  createdAt: string
}

export interface AdminOverviewStats {
  totalClients: number
  publishedWorks: number
  totalVideos: number
  clientVideos: number
  heroVideos: number
  activeHeroVideos: number
  totalImages: number
}

export interface AdminDashboardOverviewState {
  configured: boolean
  authenticated: boolean
  adminEmail: string | null
  adminRole: string | null
  metrics: AdminDashboardMetrics
  overviewStats: AdminOverviewStats
  recentUploads: AdminRecentUploadItem[]
  recentProjects: ProjectWithRelations[]
  recentActivities: AdminActivityLog[]
}

export interface AdminProjectsState {
  configured: boolean
  authenticated: boolean
  adminEmail: string | null
  adminRole: string | null
  projects: ProjectWithRelations[]
  categories: Category[]
}

export interface AdminHeroVideosState {
  configured: boolean
  authenticated: boolean
  adminEmail: string | null
  adminRole: string | null
  migrationPending?: boolean
  schemaError?: string | null
  videos: HeroVideo[]
  maxActiveVideos: number
  maxSizeMb: number
}

export interface AdminCategoriesState {
  configured: boolean
  authenticated: boolean
  adminEmail: string | null
  adminRole: string | null
  categories: CategoryWithProjectCount[]
}

export interface AdminMediaLibraryState {
  configured: boolean
  authenticated: boolean
  adminEmail: string | null
  adminRole: string | null
  mediaItems: ProjectMediaWithProject[]
  projects: ProjectWithRelations[]
}

export interface AdminVideosState {
  configured: boolean
  authenticated: boolean
  adminEmail: string | null
  adminRole: string | null
  videos: ProjectMediaWithProject[]
  projects: ProjectWithRelations[]
  categories: Category[]
}

export interface AdminSettingsState {
  configured: boolean
  authenticated: boolean
  adminEmail: string | null
  adminRole: string | null
  settings: SiteSettings
}

export interface AdminClientsState {
  configured: boolean
  authenticated: boolean
  adminEmail: string | null
  adminRole: string | null
  migrationPending?: boolean
  schemaError?: string | null
  initialClientSlug?: string | null
  clients: ClientWithStats[]
  mediaItems: ProjectMediaWithProject[]
  projects: ProjectWithRelations[]
  categories: Category[]
}

const EMPTY_METRICS: AdminDashboardMetrics = {
  totalProjects: 0,
  publishedProjects: 0,
  draftProjects: 0,
  archivedProjects: 0,
  featuredProjects: 0,
  totalCategories: 0,
  activeCategories: 0,
}

const EMPTY_OVERVIEW_STATS: AdminOverviewStats = {
  totalClients: 0,
  publishedWorks: 0,
  totalVideos: 0,
  clientVideos: 0,
  heroVideos: 0,
  activeHeroVideos: 0,
  totalImages: 0,
}

async function runAction<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await fn()
    return { ok: true, data }
  } catch (err) {
    if (err instanceof z.ZodError) {
      return {
        ok: false,
        error: err.issues[0]?.message ?? 'Invalid input payload.',
      }
    }
    if (err instanceof Error && err.message) {
      return { ok: false, error: err.message }
    }
    return { ok: false, error: 'An unexpected server error occurred.' }
  }
}

const ADMIN_CACHE_TAG = 'betroverse-admin'
const PUBLIC_CACHE_TAG = 'betroverse-public'

function revalidateAllRoutes() {
  updateTag(PUBLIC_CACHE_TAG)
  updateTag(ADMIN_CACHE_TAG)
  revalidatePath('/', 'layout')
  revalidatePath('/portfolio')
  revalidatePath('/clients', 'layout')
  revalidatePath('/admin', 'layout')
}

const getCachedAdminProfile = unstable_cache(
  async (userId: string): Promise<AdminProfile | null> => {
    const db = await getMongoDb()
    const doc = await db
      .collection<AdminProfile>('admin_profiles')
      .findOne(
        { user_id: userId },
        { projection: { _id: 0, id: 1, user_id: 1, email: 1, role: 1, created_at: 1 } },
      )
    if (!doc || (doc.role !== 'admin' && doc.role !== 'super_admin')) {
      return null
    }
    return doc
  },
  ['admin-profile-by-uid'],
  { revalidate: 300, tags: [ADMIN_CACHE_TAG] },
)

const getFastAdminSession = cache(
  async (): Promise<{ email: string; role: string } | null> => {
    const token = await getAdminSessionCookie()
    if (!token) return null
    const profile = await getCachedAdminProfile(token.uid)
    if (!profile) return null
    return { email: profile.email, role: profile.role }
  },
)

const getCachedAdminOverviewSnapshot = unstable_cache(
  async () => {
    const db = await getMongoDb()
    const [allProjects, categories, mediaRows, clientRows, heroVideoRows, recentActivities] =
      await Promise.all([
        db
          .collection<Project>('projects')
          .find(
            {},
            {
              projection: {
                _id: 0,
                id: 1,
                title: 1,
                slug: 1,
                client_id: 1,
                category_id: 1,
                status: 1,
                featured: 1,
                updated_at: 1,
              },
            },
          )
          .sort({ updated_at: -1 })
          .toArray(),
        db
          .collection<Category>('categories')
          .find({}, { projection: { _id: 0, id: 1, name: 1, status: 1 } })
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
                media_role: 1,
                media_url: 1,
                thumbnail_url: 1,
                title: 1,
                caption: 1,
                status: 1,
                display_order: 1,
                created_at: 1,
              },
            },
          )
          .sort({ created_at: -1 })
          .toArray(),
        db
          .collection<Client>('clients')
          .find({}, { projection: { _id: 0, id: 1, name: 1, slug: 1, status: 1 } })
          .toArray(),
        db
          .collection<HeroVideo>('hero_videos')
          .find(
            {},
            {
              projection: {
                _id: 0,
                id: 1,
                title: 1,
                thumbnail_url: 1,
                is_active: 1,
                created_at: 1,
              },
            },
          )
          .sort({ created_at: -1 })
          .toArray(),
        db
          .collection<AdminActivityLog>('admin_activity_logs')
          .find({}, { projection: { _id: 0 } })
          .sort({ created_at: -1 })
          .limit(8)
          .toArray()
          .catch(() => []),
      ])

    const metrics: AdminDashboardMetrics = {
      totalProjects: allProjects.length,
      publishedProjects: allProjects.filter((p) => p.status === 'published').length,
      draftProjects: allProjects.filter((p) => p.status === 'draft').length,
      archivedProjects: allProjects.filter((p) => p.status === 'archived').length,
      featuredProjects: allProjects.filter((p) => p.featured).length,
      totalCategories: categories.length,
      activeCategories: categories.filter((c) => c.status === 'active').length,
    }

    const clientMap = new Map(clientRows.map((c) => [c.id, c]))
    const projClientMap = new Map(allProjects.map((p) => [p.id, p.client_id]))

    const clientVideos = mediaRows.filter((m) => m.media_type === 'video').length
    const activeHeroVideos = heroVideoRows.filter((v) => v.is_active).length
    const overviewStats: AdminOverviewStats = {
      totalClients: clientRows.filter((c) => c.status === 'active').length,
      publishedWorks: mediaRows.filter((m) => m.status === 'published').length,
      totalVideos: clientVideos + heroVideoRows.length,
      clientVideos,
      heroVideos: heroVideoRows.length,
      activeHeroVideos,
      totalImages: mediaRows.filter((m) => m.media_type === 'image').length,
    }

    const recentUploads: AdminRecentUploadItem[] = [
      ...mediaRows.slice(0, 8).map((m) => {
        const resolvedClientId = m.client_id ?? projClientMap.get(m.project_id) ?? null
        const client = resolvedClientId ? clientMap.get(resolvedClientId) : null
        return {
          id: m.id,
          title:
            m.title ||
            m.caption ||
            `${client?.name ?? 'Client'} ${m.media_type === 'video' ? 'Video' : m.media_role}`,
          kind: m.media_type === 'video' ? ('video' as const) : ('image' as const),
          thumbnailUrl: m.thumbnail_url || (m.media_type === 'image' ? m.media_url : null),
          clientName: client?.name ?? null,
          status: m.status,
          href: client
            ? `/admin/clients?client=${encodeURIComponent(client.slug)}`
            : '/admin/clients',
          createdAt: m.created_at,
        }
      }),
      ...heroVideoRows.slice(0, 6).map((v) => ({
        id: v.id,
        title: v.title,
        kind: 'hero_video' as const,
        thumbnailUrl: v.thumbnail_url,
        clientName: 'Homepage Hero',
        status: v.is_active ? ('active' as const) : ('inactive' as const),
        href: '/admin/hero-videos',
        createdAt: v.created_at,
      })),
    ]
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
      .slice(0, 8)

    const catMap = new Map(categories.map((c) => [c.id, c]))
    const recentProjects: ProjectWithRelations[] = allProjects
      .slice(0, 6)
      .map((proj) => ({
        ...proj,
        category: proj.category_id ? catMap.get(proj.category_id) ?? null : null,
        media: mediaRows
          .filter((m) => m.project_id === proj.id)
          .sort((a, b) => a.display_order - b.display_order),
      })) as ProjectWithRelations[]

    return { metrics, overviewStats, recentUploads, recentProjects, recentActivities }
  },
  ['admin-overview-snapshot-v2'],
  { revalidate: 300, tags: [ADMIN_CACHE_TAG] },
)

const getCachedAdminProjectsAndCategories = unstable_cache(
  async () => {
    const db = await getMongoDb()
    const [rawProjects, categories, mediaRows] = await Promise.all([
      db
        .collection<Project>('projects')
        .find({}, { projection: { _id: 0 } })
        .sort({ display_order: 1, created_at: -1 })
        .limit(100)
        .toArray(),
      db
        .collection<Category>('categories')
        .find({}, { projection: { _id: 0 } })
        .sort({ display_order: 1, created_at: 1 })
        .toArray(),
      db
        .collection<ProjectMedia>('project_media')
        .find({}, { projection: { _id: 0 } })
        .toArray(),
    ])

    const catMap = new Map(categories.map((c) => [c.id, c]))
    const projects: ProjectWithRelations[] = rawProjects.map((proj) => ({
      ...proj,
      category: proj.category_id ? catMap.get(proj.category_id) ?? null : null,
      media: mediaRows
        .filter((m) => m.project_id === proj.id)
        .sort((a, b) => a.display_order - b.display_order),
    }))

    return { projects, categories, mediaRows }
  },
  ['admin-projects-categories'],
  { revalidate: 300, tags: [ADMIN_CACHE_TAG] },
)

const getCachedAdminClientsSnapshot = unstable_cache(
  async () => {
    const db = await getMongoDb()
    const [rawClients, rawProjects, categories, rawMedia] = await Promise.all([
      db
        .collection<Client>('clients')
        .find({}, { projection: { _id: 0 } })
        .sort({ display_order: 1, name: 1 })
        .toArray(),
      db
        .collection<Project>('projects')
        .find({}, { projection: { _id: 0 } })
        .sort({ display_order: 1, created_at: -1 })
        .limit(100)
        .toArray(),
      db
        .collection<Category>('categories')
        .find({}, { projection: { _id: 0 } })
        .sort({ display_order: 1, created_at: 1 })
        .toArray(),
      db
        .collection<ProjectMedia>('project_media')
        .find({}, { projection: { _id: 0 } })
        .sort({ display_order: 1, created_at: -1 })
        .toArray(),
    ])

    const catMap = new Map(categories.map((c) => [c.id, c]))
    const projMap = new Map(rawProjects.map((p) => [p.id, p]))
    const clientSummaryMap = new Map(
      rawClients.map((c) => [
        c.id,
        { id: c.id, name: c.name, slug: c.slug, logo_url: c.logo_url },
      ]),
    )

    const projects: ProjectWithRelations[] = rawProjects.map((proj) => ({
      ...proj,
      category: proj.category_id ? catMap.get(proj.category_id) ?? null : null,
      media: rawMedia
        .filter((m) => m.project_id === proj.id)
        .sort((a, b) => a.display_order - b.display_order),
    }))

    const mediaItems: ProjectMediaWithProject[] = rawMedia.map((media) => {
      const p = projMap.get(media.project_id) ?? null
      return {
        ...media,
        project: p
          ? { id: p.id, title: p.title, slug: p.slug, status: p.status }
          : null,
        category: media.category_id ? catMap.get(media.category_id) ?? null : null,
        client: media.client_id ? clientSummaryMap.get(media.client_id) ?? null : null,
      }
    })

    const clients: ClientWithStats[] = rawClients.map((client) => {
      const lowerName = client.name.trim().toLowerCase()
      const clientProjects = rawProjects.filter(
        (p) =>
          p.client_id === client.id ||
          (!p.client_id && p.client_name?.trim().toLowerCase() === lowerName),
      )
      const projIds = new Set(clientProjects.map((p) => p.id))
      const clientMedia = rawMedia.filter(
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

    return { clients, mediaItems, projects, categories }
  },
  ['admin-clients-snapshot'],
  { revalidate: 300, tags: [ADMIN_CACHE_TAG] },
)

const getCachedAdminHeroVideosSnapshot = unstable_cache(
  async () => {
    const db = await getMongoDb()
    const [settingsDoc, videos] = await Promise.all([
      db
        .collection<SiteSettings>('site_settings')
        .findOne(
          { id: 'default' },
          {
            projection: {
              _id: 0,
              hero_max_active_videos: 1,
              hero_video_max_size_mb: 1,
            },
          },
        ),
      db
        .collection<HeroVideo>('hero_videos')
        .find({}, { projection: { _id: 0 } })
        .sort({ display_order: 1, created_at: -1 })
        .toArray(),
    ])

    return {
      videos,
      maxActiveVideos: settingsDoc?.hero_max_active_videos ?? 5,
      maxSizeMb: settingsDoc?.hero_video_max_size_mb ?? 25,
    }
  },
  ['admin-hero-videos-snapshot'],
  { revalidate: 300, tags: [ADMIN_CACHE_TAG] },
)

const getCachedAdminSettings = unstable_cache(
  async () => getSiteSettings(),
  ['admin-site-settings'],
  { revalidate: 300, tags: [ADMIN_CACHE_TAG] },
)

export async function fetchAdminOverviewState(): Promise<AdminDashboardOverviewState> {
  if (!isMongoConfigured()) {
    return {
      configured: false,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      metrics: EMPTY_METRICS,
      overviewStats: EMPTY_OVERVIEW_STATS,
      recentUploads: [],
      recentProjects: [],
      recentActivities: [],
    }
  }

  const token = await getAdminSessionCookie()
  if (!token) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      metrics: EMPTY_METRICS,
      overviewStats: EMPTY_OVERVIEW_STATS,
      recentUploads: [],
      recentProjects: [],
      recentActivities: [],
    }
  }

  const [session, snapshot] = await Promise.all([
    getFastAdminSession(),
    getCachedAdminOverviewSnapshot(),
  ])

  if (!session) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      metrics: EMPTY_METRICS,
      overviewStats: EMPTY_OVERVIEW_STATS,
      recentUploads: [],
      recentProjects: [],
      recentActivities: [],
    }
  }

  return {
    configured: true,
    authenticated: true,
    adminEmail: session.email,
    adminRole: session.role,
    metrics: snapshot.metrics,
    overviewStats: snapshot.overviewStats,
    recentUploads: snapshot.recentUploads,
    recentProjects: snapshot.recentProjects,
    recentActivities: snapshot.recentActivities,
  }
}

export async function fetchAdminDashboardState(): Promise<AdminProjectsState> {
  if (!isMongoConfigured()) {
    return {
      configured: false,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      projects: [],
      categories: [],
    }
  }

  const token = await getAdminSessionCookie()
  if (!token) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      projects: [],
      categories: [],
    }
  }

  const [session, snapshot] = await Promise.all([
    getFastAdminSession(),
    getCachedAdminProjectsAndCategories(),
  ])

  if (!session) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      projects: [],
      categories: [],
    }
  }

  return {
    configured: true,
    authenticated: true,
    adminEmail: session.email,
    adminRole: session.role,
    projects: snapshot.projects,
    categories: snapshot.categories,
  }
}

export async function fetchAdminCategoriesState(): Promise<AdminCategoriesState> {
  if (!isMongoConfigured()) {
    return {
      configured: false,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      categories: [],
    }
  }

  const token = await getAdminSessionCookie()
  if (!token) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      categories: [],
    }
  }

  const [session, snapshot] = await Promise.all([
    getFastAdminSession(),
    getCachedAdminProjectsAndCategories(),
  ])

  if (!session) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      categories: [],
    }
  }

  const counts = new Map<string, number>()
  for (const p of snapshot.projects) {
    if (p.category_id) {
      counts.set(p.category_id, (counts.get(p.category_id) ?? 0) + 1)
    }
  }
  const categories: CategoryWithProjectCount[] = snapshot.categories.map((cat) => ({
    ...cat,
    project_count: counts.get(cat.id) ?? 0,
  }))

  return {
    configured: true,
    authenticated: true,
    adminEmail: session.email,
    adminRole: session.role,
    categories,
  }
}

export async function fetchAdminMediaLibraryState(): Promise<AdminMediaLibraryState> {
  if (!isMongoConfigured()) {
    return {
      configured: false,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      mediaItems: [],
      projects: [],
    }
  }

  const token = await getAdminSessionCookie()
  if (!token) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      mediaItems: [],
      projects: [],
    }
  }

  const [session, snapshot] = await Promise.all([
    getFastAdminSession(),
    getCachedAdminClientsSnapshot(),
  ])

  if (!session) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      mediaItems: [],
      projects: [],
    }
  }

  return {
    configured: true,
    authenticated: true,
    adminEmail: session.email,
    adminRole: session.role,
    mediaItems: snapshot.mediaItems,
    projects: snapshot.projects,
  }
}

export async function fetchAdminVideosState(): Promise<AdminVideosState> {
  if (!isMongoConfigured()) {
    return {
      configured: false,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      videos: [],
      projects: [],
      categories: [],
    }
  }

  const token = await getAdminSessionCookie()
  if (!token) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      videos: [],
      projects: [],
      categories: [],
    }
  }

  const [session, snapshot] = await Promise.all([
    getFastAdminSession(),
    getCachedAdminClientsSnapshot(),
  ])

  if (!session) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      videos: [],
      projects: [],
      categories: [],
    }
  }

  return {
    configured: true,
    authenticated: true,
    adminEmail: session.email,
    adminRole: session.role,
    videos: snapshot.mediaItems.filter((m) => m.media_type === 'video'),
    projects: snapshot.projects,
    categories: snapshot.categories,
  }
}

export async function fetchAdminSettingsState(): Promise<AdminSettingsState> {
  if (!isMongoConfigured()) {
    return {
      configured: false,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      settings: DEFAULT_SITE_SETTINGS,
    }
  }

  const token = await getAdminSessionCookie()
  if (!token) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      settings: DEFAULT_SITE_SETTINGS,
    }
  }

  const [session, settings] = await Promise.all([
    getFastAdminSession(),
    getCachedAdminSettings(),
  ])

  if (!session) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      settings: DEFAULT_SITE_SETTINGS,
    }
  }

  return {
    configured: true,
    authenticated: true,
    adminEmail: session.email,
    adminRole: session.role,
    settings,
  }
}

export async function fetchAdminProjectEditorState(input: {
  data: { id: string }
}): Promise<{
  configured: boolean
  authenticated: boolean
  adminEmail: string | null
  project: ProjectWithRelations | null
  categories: Category[]
}> {
  if (!isMongoConfigured()) {
    return {
      configured: false,
      authenticated: false,
      adminEmail: null,
      project: null,
      categories: [],
    }
  }

  const parsedId = z.object({ id: z.string().uuid() }).safeParse(input?.data)
  const token = await getAdminSessionCookie()
  if (!token) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      project: null,
      categories: [],
    }
  }

  if (!parsedId.success) {
    const session = await getFastAdminSession()
    return {
      configured: true,
      authenticated: Boolean(session),
      adminEmail: session?.email ?? null,
      project: null,
      categories: [],
    }
  }

  const [session, snapshot] = await Promise.all([
    getFastAdminSession(),
    getCachedAdminProjectsAndCategories(),
  ])

  if (!session) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      project: null,
      categories: [],
    }
  }

  return {
    configured: true,
    authenticated: true,
    adminEmail: session.email,
    project: snapshot.projects.find((p) => p.id === parsedId.data.id) ?? null,
    categories: snapshot.categories,
  }
}

export async function adminSignInFn(input: { data: unknown }) {
  return runAction(async () => {
    const parsed = adminSignInSchema.parse(input.data)
    const session = await signInAdmin(parsed)
    revalidateAllRoutes()
    return { email: session.profile.email, role: session.profile.role }
  })
}

export async function adminSignOutFn() {
  return runAction(async () => {
    if (!isMongoConfigured()) return { ok: true }
    await signOutAdmin()
    revalidateAllRoutes()
    return { ok: true }
  })
}

export async function adminCreateCategoryFn(input: {
  data: unknown
}): Promise<ActionResult<Category>> {
  return runAction(async () => {
    const parsed = createCategorySchema.parse(input.data)
    const created = await createCategory(parsed)
    await logAdminActivity({
      action: 'category.created',
      entityType: 'category',
      entityId: created.id,
      entityLabel: created.name,
    })
    revalidateAllRoutes()
    return created
  })
}

export async function adminUpdateCategoryFn(input: {
  data: unknown
}): Promise<ActionResult<Category>> {
  return runAction(async () => {
    const parsed = z
      .object({ id: z.string().uuid(), data: updateCategorySchema })
      .parse(input.data)
    const updated = await updateCategory(parsed.id, parsed.data)
    await logAdminActivity({
      action: 'category.updated',
      entityType: 'category',
      entityId: updated.id,
      entityLabel: updated.name,
    })
    revalidateAllRoutes()
    return updated
  })
}

export async function adminReorderCategoriesFn(input: { data: unknown }) {
  return runAction(async () => {
    const parsed = reorderIdsSchema.parse(input.data)
    await reorderCategories(parsed)
    await logAdminActivity({
      action: 'category.reordered',
      entityType: 'category',
      entityLabel: `${parsed.length} categories`,
    })
    revalidateAllRoutes()
    return { ok: true }
  })
}

export async function adminDeleteCategoryFn(input: { data: unknown }) {
  return runAction(async () => {
    const parsed = z
      .object({
        id: z.string().uuid(),
        detachProjects: z.boolean().optional(),
        label: z.string().optional(),
      })
      .parse(input.data)
    await deleteCategory(parsed.id, {
      detachProjects: parsed.detachProjects,
    })
    await logAdminActivity({
      action: 'category.deleted',
      entityType: 'category',
      entityId: parsed.id,
      entityLabel: parsed.label ?? parsed.id,
    })
    revalidateAllRoutes()
    return { ok: true }
  })
}

export async function adminCreateProjectFn(input: {
  data: unknown
}): Promise<ActionResult<Project>> {
  return runAction(async () => {
    const parsed = createProjectSchema.parse(input.data)
    const created = await createProject(parsed)
    await logAdminActivity({
      action:
        created.status === 'published'
          ? 'project.published'
          : 'project.created',
      entityType: 'project',
      entityId: created.id,
      entityLabel: created.title,
    })
    revalidateAllRoutes()
    return created
  })
}

export async function adminUpdateProjectFn(input: {
  data: unknown
}): Promise<ActionResult<Project>> {
  return runAction(async () => {
    const parsed = z
      .object({ id: z.string().uuid(), data: updateProjectSchema })
      .parse(input.data)
    const updated = await updateProject(parsed.id, parsed.data)
    const action =
      parsed.data.status === 'published'
        ? 'project.published'
        : parsed.data.status === 'draft'
          ? 'project.unpublished'
          : 'project.updated'

    await logAdminActivity({
      action,
      entityType: 'project',
      entityId: updated.id,
      entityLabel: updated.title,
    })
    revalidateAllRoutes()
    return updated
  })
}

export async function adminReorderProjectsFn(input: { data: unknown }) {
  return runAction(async () => {
    const parsed = reorderIdsSchema.parse(input.data)
    await reorderProjects(parsed)
    await logAdminActivity({
      action: 'project.reordered',
      entityType: 'project',
      entityLabel: `${parsed.length} projects`,
    })
    revalidateAllRoutes()
    return { ok: true }
  })
}

export async function adminDeleteProjectFn(input: { data: unknown }) {
  return runAction(async () => {
    const parsed = z
      .object({ id: z.string().uuid(), label: z.string().optional() })
      .parse(input.data)
    await deleteProject(parsed.id)
    await logAdminActivity({
      action: 'project.deleted',
      entityType: 'project',
      entityId: parsed.id,
      entityLabel: parsed.label ?? parsed.id,
    })
    revalidateAllRoutes()
    return { ok: true }
  })
}

export async function adminPreviewVideoEmbedFn(input: {
  data: unknown
}): Promise<ActionResult<ParsedVideoEmbed>> {
  return runAction(async () => {
    const parsed = z
      .object({
        url: safeHttpUrlSchema,
        thumbnailUrl: safeHttpUrlSchema.nullable().optional(),
      })
      .parse(input.data)
    await requireAdmin()
    return parseVideoEmbedUrl(parsed.url, parsed.thumbnailUrl ?? null)
  })
}

export async function adminAddImageMediaFn(input: {
  data: unknown
}): Promise<ActionResult<ProjectMedia>> {
  return runAction(async () => {
    const parsed = createImageMediaSchema.parse(input.data)
    const created = await addProjectImageMedia(parsed)
    await logAdminActivity({
      action: 'media.image_uploaded',
      entityType: 'media',
      entityId: created.id,
      entityLabel: created.title || created.caption || created.media_role,
    })
    revalidateAllRoutes()
    return created
  })
}

export async function adminAddClientImageMediaFn(input: {
  data: unknown
}): Promise<ActionResult<ProjectMedia>> {
  return runAction(async () => {
    const raw = (input.data ?? {}) as Record<string, unknown>
    const clientId = z.string().uuid('Client is required').parse(raw.client_id)
    let projectId =
      typeof raw.project_id === 'string' && raw.project_id
        ? raw.project_id
        : undefined
    if (!projectId) {
      const containerProject = await ensureClientShowcaseProject(
        clientId,
        typeof raw.category_id === 'string' ? raw.category_id : null,
      )
      projectId = containerProject.id
    }
    const parsed = createImageMediaSchema.parse({
      ...raw,
      project_id: projectId,
      client_id: clientId,
    })
    const created = await addProjectImageMedia(parsed)
    await logAdminActivity({
      action: 'media.image_uploaded',
      entityType: 'media',
      entityId: created.id,
      entityLabel: created.title || created.media_role,
    })
    revalidateAllRoutes()
    return created
  })
}

export async function adminReplaceImageMediaFn(input: {
  data: unknown
}): Promise<ActionResult<ProjectMedia>> {
  return runAction(async () => {
    const parsed = z
      .object({
        mediaId: z.string().uuid(),
        publicUrl: safeHttpUrlSchema,
        storagePath: z.string().trim().min(1),
        mimeType: z.string().trim().min(1),
        fileSize: z.number().int().nonnegative(),
      })
      .parse(input.data)
    const updated = await replaceProjectImageMediaRecord(parsed)
    await logAdminActivity({
      action: 'media.image_replaced',
      entityType: 'media',
      entityId: updated.id,
      entityLabel: updated.title || updated.media_role,
    })
    revalidateAllRoutes()
    return updated
  })
}

export async function adminAddVideoEmbedFn(input: {
  data: unknown
}): Promise<ActionResult<ProjectMedia>> {
  return runAction(async () => {
    const parsed = createVideoMediaSchema.parse(input.data)
    const created = await addProjectVideoEmbed(parsed)
    await logAdminActivity({
      action: 'media.video_added',
      entityType: 'media',
      entityId: created.id,
      entityLabel: created.embed_provider ?? 'video',
    })
    revalidateAllRoutes()
    return created
  })
}

export async function adminUpdateMediaFn(input: {
  data: unknown
}): Promise<ActionResult<ProjectMedia>> {
  return runAction(async () => {
    const parsed = z
      .object({ id: z.string().uuid(), data: updateMediaSchema })
      .parse(input.data)
    const updated = await updateProjectMedia(parsed.id, parsed.data)
    await logAdminActivity({
      action: 'media.updated',
      entityType: 'media',
      entityId: updated.id,
      entityLabel: updated.caption || updated.media_role,
    })
    revalidateAllRoutes()
    return updated
  })
}

export async function adminReorderMediaFn(input: { data: unknown }) {
  return runAction(async () => {
    const parsed = z
      .object({ projectId: z.string().uuid(), orderedIds: reorderIdsSchema })
      .parse(input.data)
    await reorderProjectMedia(parsed.projectId, parsed.orderedIds)
    revalidateAllRoutes()
    return { ok: true }
  })
}

export async function adminDeleteMediaFn(input: { data: unknown }) {
  return runAction(async () => {
    const parsed = z
      .object({ id: z.string().uuid(), label: z.string().optional() })
      .parse(input.data)
    await deleteProjectMedia(parsed.id)
    await logAdminActivity({
      action: 'media.deleted',
      entityType: 'media',
      entityId: parsed.id,
      entityLabel: parsed.label ?? parsed.id,
    })
    revalidateAllRoutes()
    return { ok: true }
  })
}

export async function adminUpdateSiteSettingsFn(input: {
  data: unknown
}): Promise<ActionResult<SiteSettings>> {
  return runAction(async () => {
    const parsed = updateSiteSettingsSchema.parse(input.data)
    const updated = await updateSiteSettings(parsed)
    await logAdminActivity({
      action: 'settings.updated',
      entityType: 'settings',
      entityId: 'default',
      entityLabel: updated.brand_name,
    })
    revalidateAllRoutes()
    return updated
  })
}

export async function fetchAdminClientsState(
  initialClientSlug?: string | null,
): Promise<AdminClientsState> {
  if (!isMongoConfigured()) {
    return {
      configured: false,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      migrationPending: false,
      schemaError: null,
      initialClientSlug: initialClientSlug ?? null,
      clients: [],
      mediaItems: [],
      projects: [],
      categories: [],
    }
  }

  const token = await getAdminSessionCookie()
  if (!token) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      migrationPending: false,
      schemaError: null,
      initialClientSlug: initialClientSlug ?? null,
      clients: [],
      mediaItems: [],
      projects: [],
      categories: [],
    }
  }

  try {
    const [session, snapshot] = await Promise.all([
      getFastAdminSession(),
      getCachedAdminClientsSnapshot(),
    ])

    if (!session) {
      return {
        configured: true,
        authenticated: false,
        adminEmail: null,
        adminRole: null,
        migrationPending: false,
        schemaError: null,
        initialClientSlug: initialClientSlug ?? null,
        clients: [],
        mediaItems: [],
        projects: [],
        categories: [],
      }
    }

    return {
      configured: true,
      authenticated: true,
      adminEmail: session.email,
      adminRole: session.role,
      migrationPending: false,
      schemaError: null,
      initialClientSlug: initialClientSlug ?? null,
      clients: snapshot.clients,
      mediaItems: snapshot.mediaItems,
      projects: snapshot.projects,
      categories: snapshot.categories,
    }
  } catch (err) {
    return {
      configured: true,
      authenticated: true,
      adminEmail: token.email,
      adminRole: token.role,
      migrationPending: false,
      schemaError:
        err instanceof Error
          ? err.message
          : 'Failed to load Client Works data from MongoDB.',
      initialClientSlug: initialClientSlug ?? null,
      clients: [],
      mediaItems: [],
      projects: [],
      categories: [],
    }
  }
}

export async function adminCreateClientFn(input: {
  data: unknown
}): Promise<ActionResult<Client>> {
  return runAction(async () => {
    const parsed = createClientSchema.parse(input.data)
    const created = await createClientAdmin(parsed)
    await logAdminActivity({
      action: 'client.created',
      entityType: 'client',
      entityId: created.id,
      entityLabel: created.name,
    })
    revalidateAllRoutes()
    return created
  })
}

export async function adminUpdateClientFn(input: {
  data: unknown
}): Promise<ActionResult<Client>> {
  return runAction(async () => {
    const parsed = z
      .object({ id: z.string().uuid(), data: updateClientSchema })
      .parse(input.data)
    const updated = await updateClientAdmin(parsed.id, parsed.data)
    await logAdminActivity({
      action: 'client.updated',
      entityType: 'client',
      entityId: updated.id,
      entityLabel: updated.name,
    })
    revalidateAllRoutes()
    return updated
  })
}

export async function adminEnsureClientProjectFn(input: {
  data: unknown
}): Promise<ActionResult<Project>> {
  return runAction(async () => {
    const parsed = z
      .object({
        clientId: z.string().uuid(),
        categoryId: z.string().uuid().nullable().optional(),
      })
      .parse(input.data)
    const project = await ensureClientShowcaseProject(
      parsed.clientId,
      parsed.categoryId ?? null,
    )
    revalidateAllRoutes()
    return project
  })
}

export async function adminAddClientVideoFn(input: {
  data: unknown
}): Promise<ActionResult<ProjectMedia>> {
  return runAction(async () => {
    const raw = (input.data ?? {}) as Record<string, unknown>
    const clientId = z.string().uuid('Client is required').parse(raw.client_id)
    let projectId =
      typeof raw.project_id === 'string' && raw.project_id
        ? raw.project_id
        : undefined
    if (!projectId) {
      const containerProject = await ensureClientShowcaseProject(
        clientId,
        typeof raw.category_id === 'string' ? raw.category_id : null,
      )
      projectId = containerProject.id
    }

    const parsed = createVideoMediaSchema.parse({
      ...raw,
      project_id: projectId,
      client_id: clientId,
    })
    const created = await addProjectVideoEmbed(parsed)
    await logAdminActivity({
      action: 'media.video_added',
      entityType: 'media',
      entityId: created.id,
      entityLabel: created.title || created.embed_provider || 'video',
    })
    revalidateAllRoutes()
    return created
  })
}

export async function fetchAdminHeroVideosState(): Promise<AdminHeroVideosState> {
  if (!isMongoConfigured()) {
    return {
      configured: false,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      migrationPending: false,
      schemaError: null,
      videos: [],
      maxActiveVideos: 5,
      maxSizeMb: 25,
    }
  }

  const token = await getAdminSessionCookie()
  if (!token) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      migrationPending: false,
      schemaError: null,
      videos: [],
      maxActiveVideos: 5,
      maxSizeMb: 25,
    }
  }

  try {
    const [session, snapshot] = await Promise.all([
      getFastAdminSession(),
      getCachedAdminHeroVideosSnapshot(),
    ])

    if (!session) {
      return {
        configured: true,
        authenticated: false,
        adminEmail: null,
        adminRole: null,
        migrationPending: false,
        schemaError: null,
        videos: [],
        maxActiveVideos: 5,
        maxSizeMb: 25,
      }
    }

    return {
      configured: true,
      authenticated: true,
      adminEmail: session.email,
      adminRole: session.role,
      migrationPending: false,
      schemaError: null,
      videos: snapshot.videos,
      maxActiveVideos: snapshot.maxActiveVideos,
      maxSizeMb: snapshot.maxSizeMb,
    }
  } catch (err) {
    return {
      configured: true,
      authenticated: true,
      adminEmail: token.email,
      adminRole: token.role,
      migrationPending: false,
      schemaError:
        err instanceof Error
          ? err.message
          : 'Failed to load Hero Videos from MongoDB.',
      videos: [],
      maxActiveVideos: 5,
      maxSizeMb: 25,
    }
  }
}

export async function adminCreateHeroVideoFn(input: {
  data: unknown
}): Promise<ActionResult<HeroVideo>> {
  return runAction(async () => {
    const parsed = createHeroVideoSchema.parse(input.data)
    const created = await createHeroVideoAdmin(parsed)
    await logAdminActivity({
      action: 'hero_video.uploaded',
      entityType: 'hero_video',
      entityId: created.id,
      entityLabel: created.title,
    }).catch(() => undefined)
    revalidateAllRoutes()
    return created
  })
}

export async function adminUpdateHeroVideoFn(input: {
  data: unknown
}): Promise<ActionResult<HeroVideo>> {
  return runAction(async () => {
    const parsed = z
      .object({ id: z.string().uuid(), data: updateHeroVideoSchema })
      .parse(input.data)
    const updated = await updateHeroVideoAdmin(parsed.id, parsed.data)
    await logAdminActivity({
      action: 'hero_video.updated',
      entityType: 'hero_video',
      entityId: updated.id,
      entityLabel: updated.title,
    }).catch(() => undefined)
    revalidateAllRoutes()
    return updated
  })
}

export async function adminReorderHeroVideosFn(input: {
  data: unknown
}): Promise<ActionResult<{ ok: true }>> {
  return runAction(async () => {
    const parsed = z
      .object({ orderedIds: reorderIdsSchema })
      .parse(input.data)
    await reorderHeroVideosAdmin(parsed.orderedIds)
    revalidateAllRoutes()
    return { ok: true }
  })
}

export async function adminDeleteHeroVideoFn(input: {
  data: unknown
}): Promise<ActionResult<{ ok: true }>> {
  return runAction(async () => {
    const parsed = z
      .object({ id: z.string().uuid(), label: z.string().optional() })
      .parse(input.data)
    await deleteHeroVideoAdmin(parsed.id)
    await logAdminActivity({
      action: 'hero_video.deleted',
      entityType: 'hero_video',
      entityId: parsed.id,
      entityLabel: parsed.label ?? parsed.id,
    }).catch(() => undefined)
    revalidateAllRoutes()
    return { ok: true }
  })
}

export async function adminUpdateHeroVideoSettingsFn(input: {
  data: unknown
}): Promise<ActionResult<{ maxActiveVideos: number; maxSizeMb: number }>> {
  return runAction(async () => {
    const parsed = heroVideoSettingsSchema.parse(input.data)
    const updated = await updateHeroVideoSettingsAdmin(parsed)
    await logAdminActivity({
      action: 'hero_video.settings_updated',
      entityType: 'settings',
      entityId: 'default',
      entityLabel: `Max ${updated.maxActiveVideos} videos / ${updated.maxSizeMb} MB`,
    }).catch(() => undefined)
    revalidateAllRoutes()
    return updated
  })
}

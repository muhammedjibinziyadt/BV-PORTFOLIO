'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import type {
  AdminActivityLog,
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
import { isMongoConfigured } from '@/lib/mongodb'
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

export interface AdminDashboardOverviewState {
  configured: boolean
  authenticated: boolean
  adminEmail: string | null
  adminRole: string | null
  metrics: AdminDashboardMetrics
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

function revalidateAllRoutes() {
  revalidatePath('/', 'layout')
  revalidatePath('/portfolio')
  revalidatePath('/clients', 'layout')
  revalidatePath('/admin', 'layout')
}

export async function fetchAdminOverviewState(): Promise<AdminDashboardOverviewState> {
  if (!isMongoConfigured()) {
    return {
      configured: false,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      metrics: EMPTY_METRICS,
      recentProjects: [],
      recentActivities: [],
    }
  }

  const session = await getCurrentAdminSession()
  if (!session) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      metrics: EMPTY_METRICS,
      recentProjects: [],
      recentActivities: [],
    }
  }

  const [metrics, recentProjects, recentActivities] = await Promise.all([
    getAdminDashboardMetrics(),
    listAllProjects({
      sortBy: 'updated_at',
      sortOrder: 'desc',
      limit: 6,
    }),
    listRecentAdminActivity(12).catch(() => []),
  ])

  return {
    configured: true,
    authenticated: true,
    adminEmail: session.profile.email,
    adminRole: session.profile.role,
    metrics,
    recentProjects,
    recentActivities,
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

  const session = await getCurrentAdminSession()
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

  const [projects, categories] = await Promise.all([
    listAllProjects({
      sortBy: 'display_order',
      sortOrder: 'asc',
      limit: 100,
    }),
    listAllCategories(),
  ])

  return {
    configured: true,
    authenticated: true,
    adminEmail: session.profile.email,
    adminRole: session.profile.role,
    projects,
    categories,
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

  const session = await getCurrentAdminSession()
  if (!session) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      categories: [],
    }
  }

  const categories = await listAllCategoriesWithCounts()

  return {
    configured: true,
    authenticated: true,
    adminEmail: session.profile.email,
    adminRole: session.profile.role,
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

  const session = await getCurrentAdminSession()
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

  const [mediaItems, projects] = await Promise.all([
    listAllMediaLibrary(),
    listAllProjects({
      sortBy: 'display_order',
      sortOrder: 'asc',
      limit: 100,
    }),
  ])

  return {
    configured: true,
    authenticated: true,
    adminEmail: session.profile.email,
    adminRole: session.profile.role,
    mediaItems,
    projects,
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

  const session = await getCurrentAdminSession()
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

  const [videos, projects, categories] = await Promise.all([
    listVideoMediaLibrary(),
    listAllProjects({
      sortBy: 'display_order',
      sortOrder: 'asc',
      limit: 100,
    }),
    listAllCategories(),
  ])

  return {
    configured: true,
    authenticated: true,
    adminEmail: session.profile.email,
    adminRole: session.profile.role,
    videos,
    projects,
    categories,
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

  const session = await getCurrentAdminSession()
  if (!session) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      settings: DEFAULT_SITE_SETTINGS,
    }
  }

  const settings = await getSiteSettings()
  return {
    configured: true,
    authenticated: true,
    adminEmail: session.profile.email,
    adminRole: session.profile.role,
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
  const session = await getCurrentAdminSession()
  if (!session) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      project: null,
      categories: [],
    }
  }

  if (!parsedId.success) {
    return {
      configured: true,
      authenticated: true,
      adminEmail: session.profile.email,
      project: null,
      categories: [],
    }
  }

  const [project, categories] = await Promise.all([
    getProjectById(parsedId.data.id),
    listAllCategories(),
  ])

  return {
    configured: true,
    authenticated: true,
    adminEmail: session.profile.email,
    project,
    categories,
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

  const session = await getCurrentAdminSession()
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

  const [projectsResult, categoriesResult] = await Promise.allSettled([
    listAllProjects({
      sortBy: 'display_order',
      sortOrder: 'asc',
      limit: 100,
    }),
    listAllCategories(),
  ])

  const projects =
    projectsResult.status === 'fulfilled' ? projectsResult.value : []
  const categories =
    categoriesResult.status === 'fulfilled' ? categoriesResult.value : []

  try {
    const [clients, mediaItems] = await Promise.all([
      listAllClientsAdmin(),
      listClientMediaAdmin(),
    ])

    return {
      configured: true,
      authenticated: true,
      adminEmail: session.profile.email,
      adminRole: session.profile.role,
      migrationPending: false,
      schemaError: null,
      initialClientSlug: initialClientSlug ?? null,
      clients,
      mediaItems,
      projects,
      categories,
    }
  } catch (err) {
    return {
      configured: true,
      authenticated: true,
      adminEmail: session.profile.email,
      adminRole: session.profile.role,
      migrationPending: false,
      schemaError:
        err instanceof Error
          ? err.message
          : 'Failed to load Client Works data from MongoDB.',
      initialClientSlug: initialClientSlug ?? null,
      clients: [],
      mediaItems: [],
      projects,
      categories,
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

  const session = await getCurrentAdminSession()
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

  const settingsRes = await getHeroVideoSettings()

  try {
    const videos = await listAllHeroVideosAdmin()
    return {
      configured: true,
      authenticated: true,
      adminEmail: session.profile.email,
      adminRole: session.profile.role,
      migrationPending: false,
      schemaError: null,
      videos,
      maxActiveVideos: settingsRes.maxActiveVideos,
      maxSizeMb: settingsRes.maxSizeMb,
    }
  } catch (err) {
    return {
      configured: true,
      authenticated: true,
      adminEmail: session.profile.email,
      adminRole: session.profile.role,
      migrationPending: false,
      schemaError:
        err instanceof Error
          ? err.message
          : 'Failed to load Hero Videos from MongoDB.',
      videos: [],
      maxActiveVideos: settingsRes.maxActiveVideos,
      maxSizeMb: settingsRes.maxSizeMb,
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

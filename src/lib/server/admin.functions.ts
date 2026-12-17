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
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase'
import {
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
  isClientSchemaMissingError,
  isHeroVideoSchemaMissingError,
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
  if (!isSupabaseConfigured()) {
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

  const supabase = await createSupabaseServerClient()
  const session = await getCurrentAdminSession(supabase)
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
    getAdminDashboardMetrics(supabase),
    listAllProjects(supabase, {
      sortBy: 'updated_at',
      sortOrder: 'desc',
      limit: 6,
    }),
    listRecentAdminActivity(supabase, 12).catch(() => []),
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
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      projects: [],
      categories: [],
    }
  }

  const supabase = await createSupabaseServerClient()
  const session = await getCurrentAdminSession(supabase)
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
    listAllProjects(supabase, {
      sortBy: 'display_order',
      sortOrder: 'asc',
      limit: 100,
    }),
    listAllCategories(supabase),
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
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      categories: [],
    }
  }

  const supabase = await createSupabaseServerClient()
  const session = await getCurrentAdminSession(supabase)
  if (!session) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      categories: [],
    }
  }

  const categories = await listAllCategoriesWithCounts(supabase)

  return {
    configured: true,
    authenticated: true,
    adminEmail: session.profile.email,
    adminRole: session.profile.role,
    categories,
  }
}

export async function fetchAdminMediaLibraryState(): Promise<AdminMediaLibraryState> {
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      mediaItems: [],
      projects: [],
    }
  }

  const supabase = await createSupabaseServerClient()
  const session = await getCurrentAdminSession(supabase)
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
    listAllMediaLibrary(supabase),
    listAllProjects(supabase, {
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
  if (!isSupabaseConfigured()) {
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

  const supabase = await createSupabaseServerClient()
  const session = await getCurrentAdminSession(supabase)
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
    listVideoMediaLibrary(supabase),
    listAllProjects(supabase, {
      sortBy: 'display_order',
      sortOrder: 'asc',
      limit: 100,
    }),
    listAllCategories(supabase),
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
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      settings: DEFAULT_SITE_SETTINGS,
    }
  }

  const supabase = await createSupabaseServerClient()
  const session = await getCurrentAdminSession(supabase)
  if (!session) {
    return {
      configured: true,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      settings: DEFAULT_SITE_SETTINGS,
    }
  }

  const settings = await getSiteSettings(supabase)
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
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      authenticated: false,
      adminEmail: null,
      project: null,
      categories: [],
    }
  }

  const parsedId = z.object({ id: z.string().uuid() }).safeParse(input?.data)
  const supabase = await createSupabaseServerClient()
  const session = await getCurrentAdminSession(supabase)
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
    getProjectById(supabase, parsedId.data.id),
    listAllCategories(supabase),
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
    const supabase = await createSupabaseServerClient()
    const session = await signInAdmin(supabase, parsed)
    revalidateAllRoutes()
    return { email: session.profile.email, role: session.profile.role }
  })
}

export async function adminSignOutFn() {
  return runAction(async () => {
    if (!isSupabaseConfigured()) return { ok: true }
    const supabase = await createSupabaseServerClient()
    await signOutAdmin(supabase)
    revalidateAllRoutes()
    return { ok: true }
  })
}

export async function adminCreateCategoryFn(input: {
  data: unknown
}): Promise<ActionResult<Category>> {
  return runAction(async () => {
    const parsed = createCategorySchema.parse(input.data)
    const supabase = await createSupabaseServerClient()
    const created = await createCategory(supabase, parsed)
    await logAdminActivity(supabase, {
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
    const supabase = await createSupabaseServerClient()
    const updated = await updateCategory(supabase, parsed.id, parsed.data)
    await logAdminActivity(supabase, {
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
    const supabase = await createSupabaseServerClient()
    await reorderCategories(supabase, parsed)
    await logAdminActivity(supabase, {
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
    const supabase = await createSupabaseServerClient()
    await deleteCategory(supabase, parsed.id, {
      detachProjects: parsed.detachProjects,
    })
    await logAdminActivity(supabase, {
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
    const supabase = await createSupabaseServerClient()
    const created = await createProject(supabase, parsed)
    await logAdminActivity(supabase, {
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
    const supabase = await createSupabaseServerClient()
    const updated = await updateProject(supabase, parsed.id, parsed.data)
    const action =
      parsed.data.status === 'published'
        ? 'project.published'
        : parsed.data.status === 'draft'
          ? 'project.unpublished'
          : 'project.updated'

    await logAdminActivity(supabase, {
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
    const supabase = await createSupabaseServerClient()
    await reorderProjects(supabase, parsed)
    await logAdminActivity(supabase, {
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
    const supabase = await createSupabaseServerClient()
    await deleteProject(supabase, parsed.id)
    await logAdminActivity(supabase, {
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
    const supabase = await createSupabaseServerClient()
    await requireAdmin(supabase)
    return parseVideoEmbedUrl(parsed.url, parsed.thumbnailUrl ?? null)
  })
}

export async function adminAddVideoEmbedFn(input: {
  data: unknown
}): Promise<ActionResult<ProjectMedia>> {
  return runAction(async () => {
    const parsed = createVideoMediaSchema.parse(input.data)
    const supabase = await createSupabaseServerClient()
    const created = await addProjectVideoEmbed(supabase, parsed)
    await logAdminActivity(supabase, {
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
    const supabase = await createSupabaseServerClient()
    const updated = await updateProjectMedia(supabase, parsed.id, parsed.data)
    await logAdminActivity(supabase, {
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
    const supabase = await createSupabaseServerClient()
    await reorderProjectMedia(supabase, parsed.projectId, parsed.orderedIds)
    revalidateAllRoutes()
    return { ok: true }
  })
}

export async function adminDeleteMediaFn(input: { data: unknown }) {
  return runAction(async () => {
    const parsed = z
      .object({ id: z.string().uuid(), label: z.string().optional() })
      .parse(input.data)
    const supabase = await createSupabaseServerClient()
    await deleteProjectMedia(supabase, parsed.id)
    await logAdminActivity(supabase, {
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
    const supabase = await createSupabaseServerClient()
    const updated = await updateSiteSettings(supabase, parsed)
    await logAdminActivity(supabase, {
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
  if (!isSupabaseConfigured()) {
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

  const supabase = await createSupabaseServerClient()
  const session = await getCurrentAdminSession(supabase)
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
    listAllProjects(supabase, {
      sortBy: 'display_order',
      sortOrder: 'asc',
      limit: 100,
    }),
    listAllCategories(supabase),
  ])

  const projects =
    projectsResult.status === 'fulfilled' ? projectsResult.value : []
  const categories =
    categoriesResult.status === 'fulfilled' ? categoriesResult.value : []

  try {
    const [clients, mediaItems] = await Promise.all([
      listAllClientsAdmin(supabase),
      listClientMediaAdmin(supabase),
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
    const schemaMissing = isClientSchemaMissingError(err)
    return {
      configured: true,
      authenticated: true,
      adminEmail: session.profile.email,
      adminRole: session.profile.role,
      migrationPending: schemaMissing,
      schemaError:
        err instanceof Error
          ? err.message
          : 'Failed to load Client Works data from Supabase.',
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
    const supabase = await createSupabaseServerClient()
    const created = await createClientAdmin(supabase, parsed)
    await logAdminActivity(supabase, {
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
    const supabase = await createSupabaseServerClient()
    const updated = await updateClientAdmin(supabase, parsed.id, parsed.data)
    await logAdminActivity(supabase, {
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
    const supabase = await createSupabaseServerClient()
    const project = await ensureClientShowcaseProject(
      supabase,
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
    const supabase = await createSupabaseServerClient()
    let projectId =
      typeof raw.project_id === 'string' && raw.project_id
        ? raw.project_id
        : undefined
    if (!projectId) {
      const containerProject = await ensureClientShowcaseProject(
        supabase,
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
    const created = await addProjectVideoEmbed(supabase, parsed)
    await logAdminActivity(supabase, {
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
  if (!isSupabaseConfigured()) {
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

  const supabase = await createSupabaseServerClient()
  const session = await getCurrentAdminSession(supabase)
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

  const settingsRes = await getHeroVideoSettings(supabase)

  try {
    const videos = await listAllHeroVideosAdmin(supabase)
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
    const schemaMissing = isHeroVideoSchemaMissingError(err)
    return {
      configured: true,
      authenticated: true,
      adminEmail: session.profile.email,
      adminRole: session.profile.role,
      migrationPending: schemaMissing,
      schemaError:
        err instanceof Error
          ? err.message
          : 'Failed to load Hero Videos from Supabase.',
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
    const supabase = await createSupabaseServerClient()
    const created = await createHeroVideoAdmin(supabase, parsed)
    await logAdminActivity(supabase, {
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
    const supabase = await createSupabaseServerClient()
    const updated = await updateHeroVideoAdmin(supabase, parsed.id, parsed.data)
    await logAdminActivity(supabase, {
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
    const supabase = await createSupabaseServerClient()
    await reorderHeroVideosAdmin(supabase, parsed.orderedIds)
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
    const supabase = await createSupabaseServerClient()
    await deleteHeroVideoAdmin(supabase, parsed.id)
    await logAdminActivity(supabase, {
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
    const supabase = await createSupabaseServerClient()
    const updated = await updateHeroVideoSettingsAdmin(supabase, parsed)
    await logAdminActivity(supabase, {
      action: 'hero_video.settings_updated',
      entityType: 'settings',
      entityId: 'default',
      entityLabel: `Max ${updated.maxActiveVideos} videos / ${updated.maxSizeMb} MB`,
    }).catch(() => undefined)
    revalidateAllRoutes()
    return updated
  })
}


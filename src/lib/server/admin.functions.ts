import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import type {
  AdminActivityLog,
  Category,
  CategoryWithProjectCount,
  Project,
  ProjectMedia,
  ProjectWithRelations,
  SiteSettings,
} from '@/types/database'
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase'
import {
  addProjectVideoEmbed,
  createCategory,
  createProject,
  DEFAULT_SITE_SETTINGS,
  deleteCategory,
  deleteProject,
  deleteProjectMedia,
  getAdminDashboardMetrics,
  getCurrentAdminSession,
  getProjectById,
  getSiteSettings,
  listAllCategories,
  listAllCategoriesWithCounts,
  listAllMediaLibrary,
  listAllProjects,
  listRecentAdminActivity,
  listVideoMediaLibrary,
  logAdminActivity,
  reorderCategories,
  reorderProjectMedia,
  reorderProjects,
  requireAdmin,
  signInAdmin,
  signOutAdmin,
  updateCategory,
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
  createProjectSchema,
  createVideoMediaSchema,
  reorderIdsSchema,
  updateCategorySchema,
  updateMediaSchema,
  updateProjectSchema,
  updateSiteSettingsSchema,
} from '@/lib/schemas'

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

const EMPTY_METRICS: AdminDashboardMetrics = {
  totalProjects: 0,
  publishedProjects: 0,
  draftProjects: 0,
  archivedProjects: 0,
  featuredProjects: 0,
  totalCategories: 0,
  activeCategories: 0,
}

export const fetchAdminOverviewState = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AdminDashboardOverviewState> => {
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

    const supabase = createSupabaseServerClient()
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
  },
)

export const fetchAdminDashboardState = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AdminProjectsState> => {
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

    const supabase = createSupabaseServerClient()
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
  },
)

export const fetchAdminCategoriesState = createServerFn({
  method: 'GET',
}).handler(async (): Promise<AdminCategoriesState> => {
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      authenticated: false,
      adminEmail: null,
      adminRole: null,
      categories: [],
    }
  }

  const supabase = createSupabaseServerClient()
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
})

export const fetchAdminMediaLibraryState = createServerFn({
  method: 'GET',
}).handler(async (): Promise<AdminMediaLibraryState> => {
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

  const supabase = createSupabaseServerClient()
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
    listAllProjects(supabase, { sortBy: 'display_order', sortOrder: 'asc', limit: 100 }),
  ])

  return {
    configured: true,
    authenticated: true,
    adminEmail: session.profile.email,
    adminRole: session.profile.role,
    mediaItems,
    projects,
  }
})

export const fetchAdminVideosState = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AdminVideosState> => {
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

    const supabase = createSupabaseServerClient()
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
      listAllProjects(supabase, { sortBy: 'display_order', sortOrder: 'asc', limit: 100 }),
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
  },
)

export const fetchAdminSettingsState = createServerFn({ method: 'GET' }).handler(
  async (): Promise<AdminSettingsState> => {
    if (!isSupabaseConfigured()) {
      return {
        configured: false,
        authenticated: false,
        adminEmail: null,
        adminRole: null,
        settings: DEFAULT_SITE_SETTINGS,
      }
    }

    const supabase = createSupabaseServerClient()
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
  },
)

export const fetchAdminProjectEditorState = createServerFn({ method: 'GET' })
  .validator((input: unknown) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data }): Promise<{
    configured: boolean
    authenticated: boolean
    adminEmail: string | null
    project: ProjectWithRelations | null
    categories: Category[]
  }> => {
    if (!isSupabaseConfigured()) {
      return {
        configured: false,
        authenticated: false,
        adminEmail: null,
        project: null,
        categories: [],
      }
    }
    const supabase = createSupabaseServerClient()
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

    const [project, categories] = await Promise.all([
      getProjectById(supabase, data.id),
      listAllCategories(supabase),
    ])

    return {
      configured: true,
      authenticated: true,
      adminEmail: session.profile.email,
      project,
      categories,
    }
  })

export const adminSignInFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => adminSignInSchema.parse(input))
  .handler(async ({ data }) => {
    const supabase = createSupabaseServerClient()
    const session = await signInAdmin(supabase, data)
    return { email: session.profile.email, role: session.profile.role }
  })

export const adminSignOutFn = createServerFn({ method: 'POST' }).handler(
  async () => {
    if (!isSupabaseConfigured()) return { ok: true }
    const supabase = createSupabaseServerClient()
    await signOutAdmin(supabase)
    return { ok: true }
  },
)

export const adminCreateCategoryFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => createCategorySchema.parse(input))
  .handler(async ({ data }): Promise<Category> => {
    const supabase = createSupabaseServerClient()
    const created = await createCategory(supabase, data)
    await logAdminActivity(supabase, {
      action: 'category.created',
      entityType: 'category',
      entityId: created.id,
      entityLabel: created.name,
    })
    return created
  })

export const adminUpdateCategoryFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) =>
    z.object({ id: z.string().uuid(), data: updateCategorySchema }).parse(input),
  )
  .handler(async ({ data }): Promise<Category> => {
    const supabase = createSupabaseServerClient()
    const updated = await updateCategory(supabase, data.id, data.data)
    await logAdminActivity(supabase, {
      action: 'category.updated',
      entityType: 'category',
      entityId: updated.id,
      entityLabel: updated.name,
    })
    return updated
  })

export const adminReorderCategoriesFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => reorderIdsSchema.parse(input))
  .handler(async ({ data }) => {
    const supabase = createSupabaseServerClient()
    await reorderCategories(supabase, data)
    await logAdminActivity(supabase, {
      action: 'category.reordered',
      entityType: 'category',
      entityLabel: `${data.length} categories`,
    })
    return { ok: true }
  })

export const adminDeleteCategoryFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) =>
    z
      .object({
        id: z.string().uuid(),
        detachProjects: z.boolean().optional(),
        label: z.string().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const supabase = createSupabaseServerClient()
    await deleteCategory(supabase, data.id, {
      detachProjects: data.detachProjects,
    })
    await logAdminActivity(supabase, {
      action: 'category.deleted',
      entityType: 'category',
      entityId: data.id,
      entityLabel: data.label ?? data.id,
    })
    return { ok: true }
  })

export const adminCreateProjectFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => createProjectSchema.parse(input))
  .handler(async ({ data }): Promise<Project> => {
    const supabase = createSupabaseServerClient()
    const created = await createProject(supabase, data)
    await logAdminActivity(supabase, {
      action:
        created.status === 'published'
          ? 'project.published'
          : 'project.created',
      entityType: 'project',
      entityId: created.id,
      entityLabel: created.title,
    })
    return created
  })

export const adminUpdateProjectFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) =>
    z.object({ id: z.string().uuid(), data: updateProjectSchema }).parse(input),
  )
  .handler(async ({ data }): Promise<Project> => {
    const supabase = createSupabaseServerClient()
    const updated = await updateProject(supabase, data.id, data.data)
    const action =
      data.data.status === 'published'
        ? 'project.published'
        : data.data.status === 'draft'
          ? 'project.unpublished'
          : 'project.updated'

    await logAdminActivity(supabase, {
      action,
      entityType: 'project',
      entityId: updated.id,
      entityLabel: updated.title,
    })
    return updated
  })

export const adminReorderProjectsFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => reorderIdsSchema.parse(input))
  .handler(async ({ data }) => {
    const supabase = createSupabaseServerClient()
    await reorderProjects(supabase, data)
    await logAdminActivity(supabase, {
      action: 'project.reordered',
      entityType: 'project',
      entityLabel: `${data.length} projects`,
    })
    return { ok: true }
  })

export const adminDeleteProjectFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) =>
    z.object({ id: z.string().uuid(), label: z.string().optional() }).parse(input),
  )
  .handler(async ({ data }) => {
    const supabase = createSupabaseServerClient()
    await deleteProject(supabase, data.id)
    await logAdminActivity(supabase, {
      action: 'project.deleted',
      entityType: 'project',
      entityId: data.id,
      entityLabel: data.label ?? data.id,
    })
    return { ok: true }
  })

export const adminPreviewVideoEmbedFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) =>
    z
      .object({
        url: z.string().url(),
        thumbnailUrl: z.string().url().nullable().optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }): Promise<ParsedVideoEmbed> => {
    const supabase = createSupabaseServerClient()
    await requireAdmin(supabase)
    return parseVideoEmbedUrl(data.url, data.thumbnailUrl ?? null)
  })

export const adminAddVideoEmbedFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => createVideoMediaSchema.parse(input))
  .handler(async ({ data }): Promise<ProjectMedia> => {
    const supabase = createSupabaseServerClient()
    const created = await addProjectVideoEmbed(supabase, data)
    await logAdminActivity(supabase, {
      action: 'media.video_added',
      entityType: 'media',
      entityId: created.id,
      entityLabel: created.embed_provider ?? 'video',
    })
    return created
  })

export const adminUpdateMediaFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) =>
    z.object({ id: z.string().uuid(), data: updateMediaSchema }).parse(input),
  )
  .handler(async ({ data }): Promise<ProjectMedia> => {
    const supabase = createSupabaseServerClient()
    const updated = await updateProjectMedia(supabase, data.id, data.data)
    await logAdminActivity(supabase, {
      action: 'media.updated',
      entityType: 'media',
      entityId: updated.id,
      entityLabel: updated.caption || updated.media_role,
    })
    return updated
  })

export const adminReorderMediaFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) =>
    z
      .object({ projectId: z.string().uuid(), orderedIds: reorderIdsSchema })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const supabase = createSupabaseServerClient()
    await reorderProjectMedia(supabase, data.projectId, data.orderedIds)
    return { ok: true }
  })

export const adminDeleteMediaFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) =>
    z.object({ id: z.string().uuid(), label: z.string().optional() }).parse(input),
  )
  .handler(async ({ data }) => {
    const supabase = createSupabaseServerClient()
    await deleteProjectMedia(supabase, data.id)
    await logAdminActivity(supabase, {
      action: 'media.deleted',
      entityType: 'media',
      entityId: data.id,
      entityLabel: data.label ?? data.id,
    })
    return { ok: true }
  })

export const adminUpdateSiteSettingsFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => updateSiteSettingsSchema.parse(input))
  .handler(async ({ data }): Promise<SiteSettings> => {
    const supabase = createSupabaseServerClient()
    const updated = await updateSiteSettings(supabase, data)
    await logAdminActivity(supabase, {
      action: 'settings.updated',
      entityType: 'settings',
      entityId: 'default',
      entityLabel: updated.brand_name,
    })
    return updated
  })

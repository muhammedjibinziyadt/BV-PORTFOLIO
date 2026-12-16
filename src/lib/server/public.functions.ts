import { createServerFn } from '@tanstack/react-start'
import type {
  Category,
  ProjectWithRelations,
  SiteSettings,
} from '@/types/database'
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase'
import {
  DEFAULT_SITE_SETTINGS,
  getCurrentAdminSession,
  getProjectBySlugForAdminPreview,
  getPublishedProjectBySlug,
  getSiteSettings,
  listActiveCategories,
  listFeaturedProjects,
  listPublishedProjects,
  listPublishedShowcaseVideos,
  queryPublishedProjectsPaginated,
  type PaginatedProjectsResult,
  type ProjectMediaWithProject,
} from '@/lib/services'
import { projectFilterSchema } from '@/lib/schemas'

export interface ShowcaseHomeData {
  configured: boolean
  siteSettings: SiteSettings
  categories: Category[]
  featuredProjects: ProjectWithRelations[]
  projects: ProjectWithRelations[]
  showcaseVideos: ProjectMediaWithProject[]
}

export interface PortfolioPageData {
  configured: boolean
  siteSettings: SiteSettings
  categories: Category[]
  projects: ProjectWithRelations[]
  totalCount: number
  hasMore: boolean
  showcaseVideos: ProjectMediaWithProject[]
}

export interface ProjectDetailData {
  configured: boolean
  siteSettings: SiteSettings
  isAdminPreview: boolean
  project: ProjectWithRelations | null
  relatedProjects: ProjectWithRelations[]
}

export const fetchSiteSettingsFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<SiteSettings> => {
    if (!isSupabaseConfigured()) return DEFAULT_SITE_SETTINGS
    try {
      const supabase = createSupabaseServerClient()
      return await getSiteSettings(supabase)
    } catch {
      return DEFAULT_SITE_SETTINGS
    }
  },
)

export const fetchShowcaseHomeData = createServerFn({ method: 'GET' }).handler(
  async (): Promise<ShowcaseHomeData> => {
    if (!isSupabaseConfigured()) {
      return {
        configured: false,
        siteSettings: DEFAULT_SITE_SETTINGS,
        categories: [],
        featuredProjects: [],
        projects: [],
        showcaseVideos: [],
      }
    }

    try {
      const supabase = createSupabaseServerClient()
      const [
        siteSettings,
        categories,
        featuredProjects,
        projects,
        showcaseVideos,
      ] = await Promise.all([
        getSiteSettings(supabase),
        listActiveCategories(supabase),
        listFeaturedProjects(supabase, 6),
        listPublishedProjects(supabase, {
          sortBy: 'display_order',
          sortOrder: 'asc',
          limit: 18,
          offset: 0,
        }),
        listPublishedShowcaseVideos(supabase, 6),
      ])

      return {
        configured: true,
        siteSettings,
        categories,
        featuredProjects,
        projects,
        showcaseVideos,
      }
    } catch {
      return {
        configured: true,
        siteSettings: DEFAULT_SITE_SETTINGS,
        categories: [],
        featuredProjects: [],
        projects: [],
        showcaseVideos: [],
      }
    }
  },
)

export const PORTFOLIO_PAGE_SIZE = 9

const portfolioQueryValidator = projectFilterSchema
  .pick({
    categorySlug: true,
    mediaType: true,
    search: true,
    featured: true,
    sort: true,
    limit: true,
    offset: true,
  })
  .partial()

export const fetchPortfolioPageData = createServerFn({ method: 'GET' })
  .validator((input: unknown) => portfolioQueryValidator.parse(input ?? {}))
  .handler(async ({ data }): Promise<PortfolioPageData> => {
    if (!isSupabaseConfigured()) {
      return {
        configured: false,
        siteSettings: DEFAULT_SITE_SETTINGS,
        categories: [],
        projects: [],
        totalCount: 0,
        hasMore: false,
        showcaseVideos: [],
      }
    }

    try {
      const supabase = createSupabaseServerClient()
      const [siteSettings, categories, paginated, showcaseVideos] =
        await Promise.all([
          getSiteSettings(supabase),
          listActiveCategories(supabase),
          queryPublishedProjectsPaginated(supabase, {
            categorySlug: data.categorySlug,
            mediaType: data.mediaType ?? 'all',
            search: data.search,
            featured: data.featured,
            sort: data.sort ?? 'custom',
            limit: data.limit ?? PORTFOLIO_PAGE_SIZE,
            offset: data.offset ?? 0,
          }),
          listPublishedShowcaseVideos(supabase, 6),
        ])

      return {
        configured: true,
        siteSettings,
        categories,
        projects: paginated.items,
        totalCount: paginated.totalCount,
        hasMore: paginated.hasMore,
        showcaseVideos,
      }
    } catch {
      return {
        configured: true,
        siteSettings: DEFAULT_SITE_SETTINGS,
        categories: [],
        projects: [],
        totalCount: 0,
        hasMore: false,
        showcaseVideos: [],
      }
    }
  })

export const fetchMorePortfolioProjects = createServerFn({ method: 'GET' })
  .validator((input: unknown) => portfolioQueryValidator.parse(input ?? {}))
  .handler(async ({ data }): Promise<PaginatedProjectsResult> => {
    if (!isSupabaseConfigured()) {
      return {
        items: [],
        totalCount: 0,
        hasMore: false,
        limit: data.limit ?? PORTFOLIO_PAGE_SIZE,
        offset: data.offset ?? 0,
      }
    }

    try {
      const supabase = createSupabaseServerClient()
      return await queryPublishedProjectsPaginated(supabase, {
        categorySlug: data.categorySlug,
        mediaType: data.mediaType ?? 'all',
        search: data.search,
        featured: data.featured,
        sort: data.sort ?? 'custom',
        limit: data.limit ?? PORTFOLIO_PAGE_SIZE,
        offset: data.offset ?? 0,
      })
    } catch {
      return {
        items: [],
        totalCount: 0,
        hasMore: false,
        limit: data.limit ?? PORTFOLIO_PAGE_SIZE,
        offset: data.offset ?? 0,
      }
    }
  })

export const fetchProjectDetailData = createServerFn({ method: 'GET' })
  .validator((input: unknown) => {
    const obj = (input ?? {}) as { slug?: string; preview?: boolean }
    return {
      slug: String(obj.slug ?? ''),
      preview: Boolean(obj.preview),
    }
  })
  .handler(async ({ data }): Promise<ProjectDetailData> => {
    if (!isSupabaseConfigured() || !data.slug) {
      return {
        configured: isSupabaseConfigured(),
        siteSettings: DEFAULT_SITE_SETTINGS,
        isAdminPreview: false,
        project: null,
        relatedProjects: [],
      }
    }

    try {
      const supabase = createSupabaseServerClient()
      const siteSettings = await getSiteSettings(supabase)

      let isAdminPreview = false
      let project: ProjectWithRelations | null = null

      if (data.preview) {
        const adminSession = await getCurrentAdminSession(supabase)
        if (adminSession) {
          isAdminPreview = true
          project = await getProjectBySlugForAdminPreview(supabase, data.slug)
        }
      }

      if (!project) {
        project = await getPublishedProjectBySlug(supabase, data.slug)
      }

      if (!project) {
        return {
          configured: true,
          siteSettings,
          isAdminPreview,
          project: null,
          relatedProjects: [],
        }
      }

      const candidates = await listPublishedProjects(supabase, {
        categoryId: project.category_id ?? undefined,
        limit: 4,
        offset: 0,
      })

      const relatedProjects = candidates
        .filter((item) => item.id !== project.id)
        .slice(0, 3)

      return {
        configured: true,
        siteSettings,
        isAdminPreview,
        project,
        relatedProjects,
      }
    } catch {
      return {
        configured: true,
        siteSettings: DEFAULT_SITE_SETTINGS,
        isAdminPreview: false,
        project: null,
        relatedProjects: [],
      }
    }
  })

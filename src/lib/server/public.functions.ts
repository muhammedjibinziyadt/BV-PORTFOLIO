'use server'

import type {
  Category,
  Client,
  ClientWithStats,
  HeroVideo,
  ProjectWithRelations,
  SiteSettings,
} from '@/types/database'
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase'
import {
  DEFAULT_SITE_SETTINGS,
  getCurrentAdminSession,
  getProjectBySlugForAdminPreview,
  getPublicClientPortfolio,
  getPublishedProjectBySlug,
  getSiteSettings,
  listActiveCategories,
  listActiveHeroVideosPublic,
  listFeaturedClientVideos,
  listFeaturedProjects,
  listPublicClientsWithStats,
  listPublishedProjects,
  listPublishedShowcaseVideos,
  queryPublishedProjectsPaginated,
  type PaginatedProjectsResult,
  type ProjectMediaWithProject,
} from '@/lib/services'
import { PORTFOLIO_PAGE_SIZE, projectFilterSchema } from '@/lib/schemas'

export interface ShowcaseHomeData {
  configured: boolean
  siteSettings: SiteSettings
  categories: Category[]
  featuredProjects: ProjectWithRelations[]
  projects: ProjectWithRelations[]
  showcaseVideos: ProjectMediaWithProject[]
  heroVideos: HeroVideo[]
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

export interface ClientsShowcaseData {
  configured: boolean
  siteSettings: SiteSettings
  clients: ClientWithStats[]
  featuredVideos: ProjectMediaWithProject[]
}

export interface ClientDetailData {
  configured: boolean
  siteSettings: SiteSettings
  client: Client | null
  projects: ProjectWithRelations[]
  mediaItems: ProjectMediaWithProject[]
  featuredVideos: ProjectMediaWithProject[]
  categories: Category[]
}

export async function fetchClientsShowcaseData(): Promise<ClientsShowcaseData> {
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      siteSettings: DEFAULT_SITE_SETTINGS,
      clients: [],
      featuredVideos: [],
    }
  }

  try {
    const supabase = await createSupabaseServerClient()
    const [siteSettings, clients, featuredVideos] = await Promise.all([
      getSiteSettings(supabase),
      listPublicClientsWithStats(supabase),
      listFeaturedClientVideos(supabase, 16),
    ])

    return {
      configured: true,
      siteSettings,
      clients,
      featuredVideos,
    }
  } catch {
    return {
      configured: true,
      siteSettings: DEFAULT_SITE_SETTINGS,
      clients: [],
      featuredVideos: [],
    }
  }
}

export async function fetchClientPortfolioData(input: {
  slug: string
}): Promise<ClientDetailData> {
  if (!isSupabaseConfigured() || !input.slug) {
    return {
      configured: isSupabaseConfigured(),
      siteSettings: DEFAULT_SITE_SETTINGS,
      client: null,
      projects: [],
      mediaItems: [],
      featuredVideos: [],
      categories: [],
    }
  }

  try {
    const supabase = await createSupabaseServerClient()
    const [siteSettings, portfolio] = await Promise.all([
      getSiteSettings(supabase),
      getPublicClientPortfolio(supabase, input.slug),
    ])

    if (!portfolio) {
      return {
        configured: true,
        siteSettings,
        client: null,
        projects: [],
        mediaItems: [],
        featuredVideos: [],
        categories: [],
      }
    }

    return {
      configured: true,
      siteSettings,
      client: portfolio.client,
      projects: portfolio.projects,
      mediaItems: portfolio.mediaItems,
      featuredVideos: portfolio.featuredVideos,
      categories: portfolio.categories,
    }
  } catch {
    return {
      configured: true,
      siteSettings: DEFAULT_SITE_SETTINGS,
      client: null,
      projects: [],
      mediaItems: [],
      featuredVideos: [],
      categories: [],
    }
  }
}

export async function fetchSiteSettingsFn(): Promise<SiteSettings> {
  if (!isSupabaseConfigured()) return DEFAULT_SITE_SETTINGS
  try {
    const supabase = await createSupabaseServerClient()
    return await getSiteSettings(supabase)
  } catch {
    return DEFAULT_SITE_SETTINGS
  }
}

export async function fetchShowcaseHomeData(): Promise<ShowcaseHomeData> {
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      siteSettings: DEFAULT_SITE_SETTINGS,
      categories: [],
      featuredProjects: [],
      projects: [],
      showcaseVideos: [],
      heroVideos: [],
    }
  }

  try {
    const supabase = await createSupabaseServerClient()
    const siteSettings = await getSiteSettings(supabase)
    const maxHeroActive = siteSettings.hero_max_active_videos ?? 5
    const [
      categories,
      featuredProjects,
      projects,
      showcaseVideos,
      heroVideos,
    ] = await Promise.all([
      listActiveCategories(supabase),
      listFeaturedProjects(supabase, 6),
      listPublishedProjects(supabase, {
        sortBy: 'display_order',
        sortOrder: 'asc',
        limit: 18,
        offset: 0,
      }),
      listPublishedShowcaseVideos(supabase, 15),
      listActiveHeroVideosPublic(supabase, maxHeroActive),
    ])

    return {
      configured: true,
      siteSettings,
      categories,
      featuredProjects,
      projects,
      showcaseVideos,
      heroVideos,
    }
  } catch {
    return {
      configured: true,
      siteSettings: DEFAULT_SITE_SETTINGS,
      categories: [],
      featuredProjects: [],
      projects: [],
      showcaseVideos: [],
      heroVideos: [],
    }
  }
}

export async function fetchPortfolioPageData(input?: {
  data?: unknown
}): Promise<PortfolioPageData> {
  const data = portfolioQueryValidator.parse(input?.data ?? {})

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
    const supabase = await createSupabaseServerClient()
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
        listPublishedShowcaseVideos(supabase, 15),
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
}

export async function fetchMorePortfolioProjects(input: {
  data?: unknown
}): Promise<PaginatedProjectsResult> {
  const data = portfolioQueryValidator.parse(input?.data ?? {})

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
    const supabase = await createSupabaseServerClient()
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
}

export async function fetchProjectDetailData(input: {
  data: { slug?: string; preview?: boolean }
}): Promise<ProjectDetailData> {
  const slug = String(input?.data?.slug ?? '')
  const preview = Boolean(input?.data?.preview)

  if (!isSupabaseConfigured() || !slug) {
    return {
      configured: isSupabaseConfigured(),
      siteSettings: DEFAULT_SITE_SETTINGS,
      isAdminPreview: false,
      project: null,
      relatedProjects: [],
    }
  }

  try {
    const supabase = await createSupabaseServerClient()
    const siteSettings = await getSiteSettings(supabase)

    let isAdminPreview = false
    let project: ProjectWithRelations | null = null

    if (preview) {
      const adminSession = await getCurrentAdminSession(supabase)
      if (adminSession) {
        isAdminPreview = true
        project = await getProjectBySlugForAdminPreview(supabase, slug)
      }
    }

    if (!project) {
      project = await getPublishedProjectBySlug(supabase, slug)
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
}

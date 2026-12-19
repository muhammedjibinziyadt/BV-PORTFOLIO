'use server'

import type {
  Category,
  Client,
  ClientWithStats,
  HeroVideo,
  ProjectWithRelations,
  SiteSettings,
} from '@/types/database'
import { isMongoConfigured } from '@/lib/mongodb'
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
  if (!isMongoConfigured()) {
    return {
      configured: false,
      siteSettings: DEFAULT_SITE_SETTINGS,
      clients: [],
      featuredVideos: [],
    }
  }

  try {
    const [siteSettings, clients, featuredVideos] = await Promise.all([
      getSiteSettings(),
      listPublicClientsWithStats(),
      listFeaturedClientVideos(16),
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
  if (!isMongoConfigured() || !input.slug) {
    return {
      configured: isMongoConfigured(),
      siteSettings: DEFAULT_SITE_SETTINGS,
      client: null,
      projects: [],
      mediaItems: [],
      featuredVideos: [],
      categories: [],
    }
  }

  try {
    const [siteSettings, portfolio] = await Promise.all([
      getSiteSettings(),
      getPublicClientPortfolio(input.slug),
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
  if (!isMongoConfigured()) return DEFAULT_SITE_SETTINGS
  try {
    return await getSiteSettings()
  } catch {
    return DEFAULT_SITE_SETTINGS
  }
}

export async function fetchShowcaseHomeData(): Promise<ShowcaseHomeData> {
  if (!isMongoConfigured()) {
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
    const siteSettings = await getSiteSettings()
    const maxHeroActive = siteSettings.hero_max_active_videos ?? 5
    const [
      categories,
      featuredProjects,
      projects,
      showcaseVideos,
      heroVideos,
    ] = await Promise.all([
      listActiveCategories(),
      listFeaturedProjects(6),
      listPublishedProjects({
        sortBy: 'display_order',
        sortOrder: 'asc',
        limit: 18,
        offset: 0,
      }),
      listPublishedShowcaseVideos(15),
      listActiveHeroVideosPublic(maxHeroActive),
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

  if (!isMongoConfigured()) {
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
    const [siteSettings, categories, paginated, showcaseVideos] =
      await Promise.all([
        getSiteSettings(),
        listActiveCategories(),
        queryPublishedProjectsPaginated({
          categorySlug: data.categorySlug,
          mediaType: data.mediaType ?? 'all',
          search: data.search,
          featured: data.featured,
          sort: data.sort ?? 'custom',
          limit: data.limit ?? PORTFOLIO_PAGE_SIZE,
          offset: data.offset ?? 0,
        }),
        listPublishedShowcaseVideos(15),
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

  if (!isMongoConfigured()) {
    return {
      items: [],
      totalCount: 0,
      hasMore: false,
      limit: data.limit ?? PORTFOLIO_PAGE_SIZE,
      offset: data.offset ?? 0,
    }
  }

  try {
    return await queryPublishedProjectsPaginated({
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

  if (!isMongoConfigured() || !slug) {
    return {
      configured: isMongoConfigured(),
      siteSettings: DEFAULT_SITE_SETTINGS,
      isAdminPreview: false,
      project: null,
      relatedProjects: [],
    }
  }

  try {
    const siteSettings = await getSiteSettings()

    let isAdminPreview = false
    let project: ProjectWithRelations | null = null

    if (preview) {
      const adminSession = await getCurrentAdminSession()
      if (adminSession) {
        isAdminPreview = true
        project = await getProjectBySlugForAdminPreview(slug)
      }
    }

    if (!project) {
      project = await getPublishedProjectBySlug(slug)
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

    const candidates = await listPublishedProjects({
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

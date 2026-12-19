'use server'

import { unstable_cache } from 'next/cache'
import { cache } from 'react'
import type {
  Category,
  Client,
  ClientWithStats,
  HeroVideo,
  ProjectWithRelations,
  SiteSettings,
} from '@/types/database'
import { DEFAULT_SITE_SETTINGS } from '@/lib/constants/siteSettings'
import { isMongoConfigured } from '@/lib/mongodb'
import {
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
  listPublishedGlobalShowcaseMedia,
  listPublishedProjects,
  listPublishedShowcaseVideos,
  queryPublishedProjectsPaginated,
  type PaginatedProjectsResult,
  type ProjectMediaWithProject,
} from '@/lib/services'
import { PORTFOLIO_PAGE_SIZE, projectFilterSchema } from '@/lib/schemas'

const PUBLIC_CACHE_TAG = 'betroverse-public'

export interface ShowcaseHomeData {
  configured: boolean
  siteSettings: SiteSettings
  categories: Category[]
  clients: ClientWithStats[]
  featuredProjects: ProjectWithRelations[]
  projects: ProjectWithRelations[]
  globalMedia: ProjectMediaWithProject[]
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

const getCachedClientsShowcase = unstable_cache(
  async (): Promise<ClientsShowcaseData> => {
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
  },
  ['public-clients-showcase'],
  { revalidate: 3600, tags: [PUBLIC_CACHE_TAG] },
)

const _fetchClientsShowcaseData = cache(
  async (): Promise<ClientsShowcaseData> => {
    if (!isMongoConfigured()) {
      return {
        configured: false,
        siteSettings: DEFAULT_SITE_SETTINGS,
        clients: [],
        featuredVideos: [],
      }
    }

    try {
      return await getCachedClientsShowcase()
    } catch {
      return {
        configured: true,
        siteSettings: DEFAULT_SITE_SETTINGS,
        clients: [],
        featuredVideos: [],
      }
    }
  },
)

export async function fetchClientsShowcaseData(): Promise<ClientsShowcaseData> {
  return _fetchClientsShowcaseData()
}

const getCachedClientPortfolio = unstable_cache(
  async (slug: string): Promise<ClientDetailData> => {
    const [siteSettings, portfolio] = await Promise.all([
      getSiteSettings(),
      getPublicClientPortfolio(slug),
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
  },
  ['public-client-detail'],
  { revalidate: 3600, tags: [PUBLIC_CACHE_TAG] },
)

const _fetchClientPortfolioData = cache(
  async (slug: string): Promise<ClientDetailData> => {
    if (!isMongoConfigured() || !slug) {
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
      return await getCachedClientPortfolio(slug)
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
  },
)

export async function fetchClientPortfolioData(input: {
  slug: string
}): Promise<ClientDetailData> {
  return _fetchClientPortfolioData(input.slug)
}

const getCachedSiteSettings = unstable_cache(
  async () => getSiteSettings(),
  ['public-site-settings'],
  { revalidate: 3600, tags: [PUBLIC_CACHE_TAG] },
)

const _fetchSiteSettingsFn = cache(async (): Promise<SiteSettings> => {
  if (!isMongoConfigured()) return DEFAULT_SITE_SETTINGS
  try {
    return await getCachedSiteSettings()
  } catch {
    return DEFAULT_SITE_SETTINGS
  }
})

export async function fetchSiteSettingsFn(): Promise<SiteSettings> {
  return _fetchSiteSettingsFn()
}

const getCachedShowcaseHomeData = unstable_cache(
  async (): Promise<ShowcaseHomeData> => {
    const siteSettings = await getSiteSettings()
    const maxHeroActive = siteSettings.hero_max_active_videos ?? 5
    const [
      categories,
      clients,
      featuredProjects,
      projects,
      globalMedia,
      showcaseVideos,
      heroVideos,
    ] = await Promise.all([
      listActiveCategories(),
      listPublicClientsWithStats(),
      listFeaturedProjects(6),
      listPublishedProjects({
        sortBy: 'display_order',
        sortOrder: 'asc',
        limit: 100,
        offset: 0,
      }),
      listPublishedGlobalShowcaseMedia(120),
      listPublishedShowcaseVideos(15),
      listActiveHeroVideosPublic(maxHeroActive),
    ])

    return {
      configured: true,
      siteSettings,
      categories,
      clients,
      featuredProjects,
      projects,
      globalMedia,
      showcaseVideos,
      heroVideos,
    }
  },
  ['public-home-showcase-v3'],
  { revalidate: 3600, tags: [PUBLIC_CACHE_TAG] },
)

const _fetchShowcaseHomeData = cache(
  async (): Promise<ShowcaseHomeData> => {
    if (!isMongoConfigured()) {
      return {
        configured: false,
        siteSettings: DEFAULT_SITE_SETTINGS,
        categories: [],
        clients: [],
        featuredProjects: [],
        projects: [],
        globalMedia: [],
        showcaseVideos: [],
        heroVideos: [],
      }
    }

    try {
      return await getCachedShowcaseHomeData()
    } catch {
      return {
        configured: true,
        siteSettings: DEFAULT_SITE_SETTINGS,
        categories: [],
        clients: [],
        featuredProjects: [],
        projects: [],
        globalMedia: [],
        showcaseVideos: [],
        heroVideos: [],
      }
    }
  },
)

export async function fetchShowcaseHomeData(): Promise<ShowcaseHomeData> {
  return _fetchShowcaseHomeData()
}

const getCachedPortfolioPage = unstable_cache(
  async (queryKey: string): Promise<PortfolioPageData> => {
    const data = portfolioQueryValidator.parse(JSON.parse(queryKey))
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
  },
  ['public-portfolio-page'],
  { revalidate: 3600, tags: [PUBLIC_CACHE_TAG] },
)

const _fetchPortfolioPageData = cache(
  async (normalizedKey: string): Promise<PortfolioPageData> => {
    try {
      return await getCachedPortfolioPage(normalizedKey)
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
  },
)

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

  const normalizedKey = JSON.stringify({
    categorySlug: data.categorySlug ?? null,
    mediaType: data.mediaType ?? 'all',
    search: data.search ?? null,
    featured: data.featured ?? null,
    sort: data.sort ?? 'custom',
    limit: data.limit ?? PORTFOLIO_PAGE_SIZE,
    offset: data.offset ?? 0,
  })
  return _fetchPortfolioPageData(normalizedKey)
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

const getCachedPublishedProjectDetail = unstable_cache(
  async (slug: string): Promise<ProjectDetailData> => {
    const [siteSettings, project] = await Promise.all([
      getSiteSettings(),
      getPublishedProjectBySlug(slug),
    ])

    if (!project) {
      return {
        configured: true,
        siteSettings,
        isAdminPreview: false,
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
      isAdminPreview: false,
      project,
      relatedProjects,
    }
  },
  ['public-project-detail'],
  { revalidate: 3600, tags: [PUBLIC_CACHE_TAG] },
)

const _fetchProjectDetailData = cache(
  async (slug: string, preview: boolean): Promise<ProjectDetailData> => {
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
      if (!preview) {
        return await getCachedPublishedProjectDetail(slug)
      }

      const [siteSettings, adminSession] = await Promise.all([
        getCachedSiteSettings(),
        getCurrentAdminSession(),
      ])

      if (!adminSession) {
        return await getCachedPublishedProjectDetail(slug)
      }

      const project = await getProjectBySlugForAdminPreview(slug)
      if (!project) {
        return {
          configured: true,
          siteSettings,
          isAdminPreview: true,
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
        isAdminPreview: true,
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
  },
)

export async function fetchProjectDetailData(input: {
  data: { slug?: string; preview?: boolean }
}): Promise<ProjectDetailData> {
  const slug = String(input?.data?.slug ?? '')
  const preview = Boolean(input?.data?.preview)
  return _fetchProjectDetailData(slug, preview)
}

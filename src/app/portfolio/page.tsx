import type { Metadata } from 'next'
import {
  PortfolioCatalogClient,
  type PortfolioSearchState,
} from '@/components/portfolio/PortfolioCatalogClient'
import {
  PORTFOLIO_PAGE_SIZE,
  portfolioMediaFilterSchema,
  portfolioSortSchema,
} from '@/lib/schemas/project'
import {
  buildCollectionJsonLd,
  buildNextMetadata,
  getSiteBaseUrl,
  truncateSeoDescription,
} from '@/lib/seo/metadata'
import { fetchPortfolioPageData } from '@/lib/server/public.functions'

export const dynamic = 'force-dynamic'

function parsePortfolioSearch(
  raw: Record<string, string | string[] | undefined>,
): PortfolioSearchState {
  const category = typeof raw.category === 'string' && raw.category.trim()
    ? raw.category.trim()
    : undefined
  const mediaRaw = typeof raw.media === 'string' ? raw.media : undefined
  const sortRaw = typeof raw.sort === 'string' ? raw.sort : undefined
  const parsedMedia = portfolioMediaFilterSchema.safeParse(mediaRaw)
  const parsedSort = portfolioSortSchema.safeParse(sortRaw)
  const q = typeof raw.q === 'string' && raw.q.trim() ? raw.q.trim() : undefined

  return {
    category,
    media:
      parsedMedia.success && parsedMedia.data !== 'all'
        ? parsedMedia.data
        : undefined,
    sort:
      parsedSort.success && parsedSort.data !== 'custom'
        ? parsedSort.data
        : undefined,
    featured:
      raw.featured === 'true' || raw.featured === '1' ? true : undefined,
    q,
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const data = await fetchPortfolioPageData({
    data: { limit: PORTFOLIO_PAGE_SIZE, offset: 0 },
  })
  const brand = data.siteSettings?.brand_name ?? 'Betroverse'
  return buildNextMetadata({
    title: `Portfolio — ${brand}`,
    description: truncateSeoDescription(
      data.siteSettings?.hero_description,
      `Explore creative works, brand systems, campaigns, and films by ${brand}.`,
    ),
    path: '/portfolio',
    siteName: brand,
  })
}

export default async function PortfolioPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const rawSearch = await searchParams
  const search = parsePortfolioSearch(rawSearch)

  const data = await fetchPortfolioPageData({
    data: {
      categorySlug: search.category,
      mediaType: search.media ?? 'all',
      sort: search.sort ?? 'custom',
      featured: search.featured,
      search: search.q,
      limit: PORTFOLIO_PAGE_SIZE,
      offset: 0,
    },
  })

  const baseUrl = getSiteBaseUrl()
  const jsonLd = buildCollectionJsonLd(
    data.siteSettings,
    baseUrl,
    data.projects,
  )

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <PortfolioCatalogClient initialData={data} search={search} />
    </>
  )
}

'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  ArrowUpRight,
  Film,
  Loader2,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState, useTransition } from 'react'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { ResponsiveImage } from '@/components/portfolio/ResponsiveImage'
import { VideoShowcaseCard } from '@/components/portfolio/VideoShowcaseCard'
import {
  PORTFOLIO_PAGE_SIZE,
  type PortfolioMediaFilter,
  type PortfolioSortOption,
} from '@/lib/schemas/project'
import {
  fetchMorePortfolioProjects,
  type PortfolioPageData,
} from '@/lib/server/public.functions'
import type { ProjectWithRelations } from '@/types/database'
import { cn } from '@/utils/cn'

export type PortfolioSearchState = {
  category?: string
  media?: PortfolioMediaFilter
  sort?: PortfolioSortOption
  featured?: boolean
  q?: string
}

const MEDIA_FILTER_OPTIONS: Array<{
  value: PortfolioMediaFilter
  label: string
}> = [
  { value: 'all', label: 'All' },
  { value: 'images', label: 'Images' },
  { value: 'videos', label: 'Videos' },
  { value: 'instagram_reel', label: 'Instagram Reels' },
  { value: 'instagram_post', label: 'Instagram Posts' },
  { value: 'youtube', label: 'YouTube Videos' },
  { value: 'vimeo', label: 'Vimeo Videos' },
]

export function PortfolioCatalogClient({
  initialData,
  search,
}: {
  initialData: PortfolioPageData
  search: PortfolioSearchState
}) {
  const {
    configured,
    siteSettings,
    categories,
    projects,
    totalCount,
    hasMore: initialHasMore,
    showcaseVideos,
  } = initialData

  const router = useRouter()
  const pathname = usePathname() || '/portfolio'
  const [isPending, startTransition] = useTransition()

  const [queryInput, setQueryInput] = useState(search.q ?? '')
  const [debouncingSearch, setDebouncingSearch] = useState(false)
  const searchTimerRef = useRef<number | null>(null)
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)

  const [displayedProjects, setDisplayedProjects] =
    useState<ProjectWithRelations[]>(projects)
  const [hasMore, setHasMore] = useState(initialHasMore)
  const [loadingMore, setLoadingMore] = useState(false)

  useEffect(() => {
    setDisplayedProjects(projects)
    setHasMore(initialHasMore)
  }, [projects, initialHasMore])

  useEffect(() => {
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current)
      searchTimerRef.current = null
    }
    setDebouncingSearch(false)
    setQueryInput(search.q ?? '')
  }, [search.q])

  useEffect(() => {
    return () => {
      if (searchTimerRef.current !== null) {
        window.clearTimeout(searchTimerRef.current)
      }
    }
  }, [])

  const updateSearchParams = (next: PortfolioSearchState) => {
    const params = new URLSearchParams()
    if (next.category) params.set('category', next.category)
    if (next.media && next.media !== 'all') params.set('media', next.media)
    if (next.sort && next.sort !== 'custom') params.set('sort', next.sort)
    if (next.featured) params.set('featured', 'true')
    if (next.q) params.set('q', next.q)

    const qs = params.toString()
    startTransition(() => {
      router.push(qs ? `${pathname}?${qs}` : pathname)
    })
  }

  const handleSearchInputChange = (nextValue: string) => {
    setQueryInput(nextValue)
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current)
    }

    const normalized = nextValue.trim() || undefined
    if (normalized === (search.q || undefined)) {
      setDebouncingSearch(false)
      return
    }

    setDebouncingSearch(true)
    searchTimerRef.current = window.setTimeout(() => {
      searchTimerRef.current = null
      setDebouncingSearch(false)
      updateSearchParams({ ...search, q: normalized })
    }, 350)
  }

  const handleClearSearch = () => {
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current)
      searchTimerRef.current = null
    }
    setDebouncingSearch(false)
    setQueryInput('')
    if (search.q) {
      updateSearchParams({ ...search, q: undefined })
    }
  }

  const activeMedia = search.media ?? 'all'
  const activeSort = search.sort ?? 'custom'
  const activeFilterCount =
    (search.category ? 1 : 0) +
    (activeMedia !== 'all' ? 1 : 0) +
    (search.featured ? 1 : 0) +
    (activeSort !== 'custom' ? 1 : 0) +
    (search.q ? 1 : 0)

  const handleCategoryChange = (slug?: string) => {
    updateSearchParams({ ...search, category: slug || undefined })
  }

  const handleMediaFilterChange = (media: PortfolioMediaFilter) => {
    updateSearchParams({
      ...search,
      media: media === 'all' ? undefined : media,
    })
  }

  const handleSortChange = (sort: PortfolioSortOption) => {
    updateSearchParams({
      ...search,
      sort: sort === 'custom' ? undefined : sort,
    })
  }

  const handleToggleFeatured = () => {
    updateSearchParams({
      ...search,
      featured: search.featured ? undefined : true,
    })
  }

  const handleClearAll = () => {
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current)
      searchTimerRef.current = null
    }
    setDebouncingSearch(false)
    setQueryInput('')
    updateSearchParams({})
  }

  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return
    setLoadingMore(true)
    try {
      const next = await fetchMorePortfolioProjects({
        data: {
          categorySlug: search.category,
          mediaType: activeMedia,
          sort: activeSort,
          featured: search.featured,
          search: search.q,
          limit: PORTFOLIO_PAGE_SIZE,
          offset: displayedProjects.length,
        },
      })
      setDisplayedProjects((prev) => {
        const seen = new Set(prev.map((item) => item.id))
        const uniqueNew = next.items.filter((item) => !seen.has(item.id))
        return [...prev, ...uniqueNew]
      })
      setHasMore(next.hasMore)
    } finally {
      setLoadingMore(false)
    }
  }

  const isSearching = isPending || debouncingSearch

  return (
    <div className="min-h-screen bg-[#fafafb] text-[#0a0b0d]">
      <SiteHeader brandName={siteSettings.brand_name} />

      <main
        id="main-content"
        className="mx-auto max-w-[1320px] px-5 pb-24 pt-12 sm:px-8 sm:pt-16"
      >
        {/* Editorial Page Header + Search */}
        <div className="flex flex-col justify-between gap-8 border-b border-black/[0.06] pb-10 lg:flex-row lg:items-end">
          <div>
            <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#6b7280]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
              Portfolio Discovery
            </p>
            <h1 className="mt-3 text-4xl font-semibold tracking-[-0.035em] text-[#0a0b0d] sm:text-6xl">
              Selected works &amp;{' '}
              <span className="text-[#6b7280]">visual stories.</span>
            </h1>
          </div>

          <div className="flex w-full items-center gap-2.5 sm:w-auto">
            <div className="relative flex-1 sm:w-72">
              {isSearching ? (
                <Loader2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#00a854]" />
              ) : (
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7280]" />
              )}
              <input
                type="search"
                aria-label="Search projects by title, client, category, or description"
                value={queryInput}
                onChange={(e) => handleSearchInputChange(e.target.value)}
                placeholder="Search title, client, category..."
                className="w-full rounded-full border border-black/10 bg-white py-2.5 pl-10 pr-9 text-xs text-[#0a0b0d] placeholder:text-[#6b7280] focus:border-[#00d26a] focus:outline-none"
              />
              {queryInput && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={handleClearSearch}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#6b7280] hover:bg-black/5 hover:text-[#0a0b0d]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              aria-expanded={mobileFiltersOpen}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-4 py-2.5 text-xs font-medium text-[#0a0b0d] md:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Filters</span>
              {activeFilterCount > 0 && (
                <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#00d26a] text-[10px] font-semibold text-[#0a0b0d]">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Dynamic Category Filter Bar */}
        <div className="mt-7 flex items-center gap-2 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => handleCategoryChange(undefined)}
            className={cn(
              'shrink-0 rounded-full px-4 py-2 text-xs font-medium transition-colors',
              !search.category
                ? 'bg-[#0a0b0d] text-white'
                : 'border border-black/10 bg-white text-[#6b7280] hover:text-[#0a0b0d]',
            )}
          >
            All Projects
          </button>
          {categories.map((cat) => {
            const active = search.category === cat.slug
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategoryChange(cat.slug)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition-colors',
                  active
                    ? 'bg-[#0a0b0d] text-white'
                    : 'border border-black/10 bg-white text-[#6b7280] hover:text-[#0a0b0d]',
                )}
              >
                {active && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
                )}
                <span>{cat.name}</span>
              </button>
            )
          })}
        </div>

        {/* Media Type Pills, Featured Toggle & Sort Bar */}
        <div
          className={cn(
            'mt-4 flex-col justify-between gap-4 border-b border-black/[0.06] pb-6 md:flex md:flex-row md:items-center',
            mobileFiltersOpen ? 'flex' : 'hidden md:flex',
          )}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {MEDIA_FILTER_OPTIONS.map((opt) => {
              const active = activeMedia === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => handleMediaFilterChange(opt.value)}
                  className={cn(
                    'rounded-full px-3 py-1.5 text-[11px] font-medium transition-colors',
                    active
                      ? 'bg-[#b8ff3b] font-semibold text-[#0a0b0d]'
                      : 'bg-[#f3f4f6] text-[#6b7280] hover:bg-black/10 hover:text-[#0a0b0d]',
                  )}
                >
                  {opt.label}
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleToggleFeatured}
              aria-pressed={Boolean(search.featured)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors',
                search.featured
                  ? 'border-[#00d26a] bg-[#0a0b0d] text-[#b8ff3b]'
                  : 'border-black/10 bg-white text-[#6b7280] hover:text-[#0a0b0d]',
              )}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Featured</span>
            </button>

            <div className="flex items-center gap-2 text-xs text-[#6b7280]">
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <label htmlFor="portfolio-sort" className="sr-only">
                Sort projects
              </label>
              <select
                id="portfolio-sort"
                value={activeSort}
                onChange={(e) =>
                  handleSortChange(e.target.value as PortfolioSortOption)
                }
                className="rounded-full border border-black/10 bg-white px-3.5 py-2 text-xs font-medium text-[#0a0b0d] focus:border-[#00d26a] focus:outline-none"
              >
                <option value="custom">Custom Admin Order</option>
                <option value="latest">Latest Projects</option>
                <option value="oldest">Oldest Projects</option>
                <option value="featured">Featured Projects</option>
              </select>
            </div>

            {activeFilterCount > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#6b7280] underline hover:text-[#0a0b0d]"
              >
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Result Counter */}
        {configured && (
          <div className="mt-5 flex items-center justify-between text-xs text-[#6b7280]">
            <span>
              Showing{' '}
              <strong className="font-semibold text-[#0a0b0d]">
                {displayedProjects.length}
              </strong>{' '}
              of{' '}
              <strong className="font-semibold text-[#0a0b0d]">
                {totalCount}
              </strong>{' '}
              project{totalCount === 1 ? '' : 's'}
            </span>
            {isPending && (
              <span className="inline-flex items-center gap-1.5 text-[#00a854]">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Updating gallery...</span>
              </span>
            )}
          </div>
        )}

        {/* Non-uniform Editorial Project Gallery */}
        {displayedProjects.length > 0 ? (
          <>
            <div className="mt-8 grid gap-6 md:grid-cols-12">
              {displayedProjects.map((project, idx) => (
                <PortfolioGalleryCard
                  key={project.id}
                  project={project}
                  index={idx}
                />
              ))}
            </div>

            {hasMore && (
              <div className="mt-14 flex justify-center">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={handleLoadMore}
                  className="inline-flex items-center gap-2 rounded-full bg-[#0a0b0d] px-7 py-3.5 text-xs font-semibold text-white transition-all hover:bg-[#00d26a] hover:text-[#0a0b0d] disabled:opacity-50"
                >
                  {loadingMore && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  <span>
                    {loadingMore
                      ? 'Loading more projects...'
                      : `Load More Projects (${totalCount - displayedProjects.length} remaining)`}
                  </span>
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="mt-14 rounded-[28px] border border-dashed border-black/15 bg-white p-14 text-center">
            <p className="text-base font-semibold text-[#0a0b0d]">
              {configured
                ? 'No matching published projects found.'
                : 'Supabase is not connected yet.'}
            </p>
            <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#6b7280]">
              {configured
                ? 'Try clearing one of your active category, media type, or search filters.'
                : 'Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to load live projects from Supabase.'}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="rounded-full border border-black/15 px-5 py-2.5 text-xs font-semibold text-[#0a0b0d] hover:border-black/35"
                >
                  Clear All Filters
                </button>
              )}
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0a0b0d] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#00d26a] hover:text-[#0a0b0d]"
              >
                <span>Open Admin Studio</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        )}

        {/* Motion & Reels Gallery */}
        {showcaseVideos.length > 0 && (
          <section className="mt-20 border-t border-black/[0.06] pt-14">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6b7280]">
                  Motion &amp; Social Reels
                </p>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#0a0b0d] sm:text-4xl">
                  External video &amp; reel gallery.
                </h2>
              </div>
              <span className="font-mono text-xs text-[#6b7280]">
                {showcaseVideos.length} video
                {showcaseVideos.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {showcaseVideos.map((video) => (
                <VideoShowcaseCard key={video.id} video={video} />
              ))}
            </div>
          </section>
        )}
      </main>

      <SiteFooter siteSettings={siteSettings} />
    </div>
  )
}

function PortfolioGalleryCard({
  project,
  index,
}: {
  project: ProjectWithRelations
  index: number
}) {
  const spanClass =
    project.featured || index % 5 === 0
      ? 'md:col-span-7'
      : index % 5 === 1
        ? 'md:col-span-5'
        : 'md:col-span-4'

  const leadImage = project.media.find((m) => m.media_type === 'image')
  const aspectClass =
    project.featured || index % 5 === 0
      ? 'aspect-[16/10]'
      : leadImage?.width && leadImage?.height && leadImage.width > leadImage.height
        ? 'aspect-[4/3]'
        : 'aspect-[4/5]'

  const videoCount = project.media.filter((m) => m.media_type === 'video').length
  const cover =
    project.thumbnail_url ??
    leadImage?.media_url ??
    project.media.find((m) => m.thumbnail_url)?.thumbnail_url ??
    null

  return (
    <Link href={`/portfolio/${project.slug}`} className={cn('group block', spanClass)}>
      <div
        className={cn(
          'relative overflow-hidden rounded-[24px] border border-black/[0.06] bg-[#f3f4f6] shadow-xs transition-all duration-500 group-hover:-translate-y-1 group-hover:shadow-[0_24px_50px_-20px_rgba(10,11,13,0.22)]',
          aspectClass,
        )}
      >
        {cover ? (
          <ResponsiveImage
            src={cover}
            alt={leadImage?.alt_text ?? project.title}
            width={leadImage?.width}
            height={leadImage?.height}
            targetWidth={1200}
            quality={84}
            priority={index === 0}
            sizes="(max-width: 768px) 100vw, 55vw"
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full flex-col justify-between bg-[#0a0b0d] p-7 text-white">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#00d26a]">
              {project.category?.name ?? 'Betroverse Case'}
            </span>
            <p className="text-xl font-semibold">{project.title}</p>
          </div>
        )}

        <div className="absolute inset-x-4 top-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {project.category && (
              <span className="rounded-full bg-white/90 px-3 py-1 text-[11px] font-medium text-[#0a0b0d] backdrop-blur-md">
                {project.category.name}
              </span>
            )}
            {project.featured && (
              <span className="rounded-full bg-[#b8ff3b] px-3 py-1 text-[11px] font-semibold text-[#0a0b0d]">
                Featured
              </span>
            )}
          </div>
          {videoCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#0a0b0d]/85 px-2.5 py-1 text-[10px] font-medium text-white backdrop-blur-md">
              <Film className="h-3 w-3 text-[#00d26a]" />
              <span>{videoCount > 1 ? `${videoCount} Videos` : 'Video'}</span>
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-start justify-between gap-4 px-1">
        <div className="min-w-0">
          <h2 className="truncate text-lg font-semibold tracking-tight text-[#0a0b0d] transition-colors group-hover:text-[#00a854]">
            {project.title}
          </h2>
          <p className="mt-0.5 truncate text-xs text-[#6b7280]">
            {[project.client_name, project.project_type]
              .filter(Boolean)
              .join(' • ') || 'Creative Case Study'}
          </p>
        </div>
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white text-[#0a0b0d] transition-colors group-hover:border-[#00d26a] group-hover:bg-[#00d26a]">
          <ArrowUpRight className="h-4 w-4" />
        </span>
      </div>
    </Link>
  )
}

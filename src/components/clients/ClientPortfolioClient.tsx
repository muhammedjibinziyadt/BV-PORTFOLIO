'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  Film,
  Image as ImageIcon,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { FeaturedVideoCard } from '@/components/clients/FeaturedVideoCard'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { ResponsiveImage } from '@/components/portfolio/ResponsiveImage'
import type { PortfolioMediaFilter } from '@/lib/schemas/project'
import type { ClientDetailData } from '@/lib/server/public.functions'
import type { ProjectMediaWithProject } from '@/lib/services/media.service'
import { cn } from '@/utils/cn'

const MEDIA_FILTERS: Array<{ value: PortfolioMediaFilter; label: string }> = [
  { value: 'all', label: 'All Works' },
  { value: 'images', label: 'Posters & Designs' },
  { value: 'videos', label: 'All Videos' },
  { value: 'instagram_reel', label: 'Instagram Reels' },
  { value: 'instagram_post', label: 'Instagram Posts' },
  { value: 'youtube', label: 'YouTube' },
  { value: 'vimeo', label: 'Vimeo' },
]

function getInitials(name: string): string {
  return name
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function ClientPortfolioClient({ data }: { data: ClientDetailData }) {
  const { siteSettings, client, projects, mediaItems, featuredVideos } = data
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [selectedMediaType, setSelectedMediaType] =
    useState<PortfolioMediaFilter>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [lightboxItem, setLightboxItem] =
    useState<ProjectMediaWithProject | null>(null)

  const availableCategories = useMemo(() => {
    const map = new Map<string, string>()
    for (const item of mediaItems) {
      if (item.category) {
        map.set(item.category.slug, item.category.name)
      }
    }
    for (const p of projects) {
      if (p.category) {
        map.set(p.category.slug, p.category.name)
      }
    }
    return Array.from(map.entries()).map(([slug, name]) => ({ slug, name }))
  }, [mediaItems, projects])

  const filteredMedia = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return mediaItems.filter((item) => {
      if (selectedCategory !== 'all') {
        const catSlug = item.category?.slug
        if (catSlug !== selectedCategory) return false
      }
      if (selectedMediaType === 'images' && item.media_type !== 'image') {
        return false
      }
      if (selectedMediaType === 'videos' && item.media_type !== 'video') {
        return false
      }
      if (selectedMediaType === 'youtube') {
        if (
          item.media_type !== 'video' ||
          (item.embed_provider !== 'youtube' &&
            item.embed_provider !== 'youtube_short')
        ) {
          return false
        }
      } else if (
        selectedMediaType !== 'all' &&
        selectedMediaType !== 'images' &&
        selectedMediaType !== 'videos'
      ) {
        if (
          item.media_type !== 'video' ||
          item.embed_provider !== selectedMediaType
        ) {
          return false
        }
      }
      if (q) {
        const hay = [
          item.title,
          item.caption,
          item.description,
          item.media_role,
          item.category?.name,
          item.project?.title,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [mediaItems, selectedCategory, selectedMediaType, searchQuery])

  if (!client) return null

  return (
    <div className="min-h-screen bg-[#fafafb] text-[#0a0b0d]">
      <SiteHeader brandName={siteSettings.brand_name} />

      <main
        id="main-content"
        className="mx-auto max-w-[1320px] px-5 pb-24 pt-10 sm:px-8 sm:pt-14"
      >
        <Link
          href="/clients"
          className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-4 py-1.5 text-xs font-medium text-[#0a0b0d] transition-colors hover:border-black/25"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>All Clients</span>
        </Link>

        {/* Client Hero Profile */}
        <header className="mt-8 rounded-[28px] border border-black/[0.07] bg-white p-7 shadow-xs sm:p-10">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-black/[0.08] bg-[#0a0b0d] text-white">
                {client.logo_url ? (
                  <ResponsiveImage
                    src={client.logo_url}
                    alt={`${client.name} logo`}
                    targetWidth={300}
                    quality={90}
                    sizes="80px"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="font-mono text-xl font-semibold text-[#b8ff3b]">
                    {getInitials(client.name)}
                  </span>
                )}
              </div>

              <div>
                {client.industry && (
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#00a854]">
                    {client.industry}
                  </p>
                )}
                <h1 className="mt-1 text-3xl font-semibold tracking-[-0.03em] text-[#0a0b0d] sm:text-5xl">
                  {client.name}
                </h1>
                {client.short_description && (
                  <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-[#6b7280]">
                    {client.short_description}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 lg:justify-end">
              {(client.work_categories ?? []).map((cat) => (
                <span
                  key={cat}
                  className="rounded-full bg-[#f3f4f6] px-3.5 py-1.5 text-xs font-medium text-[#0a0b0d]"
                >
                  {cat}
                </span>
              ))}
            </div>
          </div>
        </header>

        {/* Client Featured / Viral Videos */}
        {featuredVideos.length > 0 && (
          <section className="mt-12 rounded-[28px] bg-[#0a0b0d] p-7 text-white sm:p-10">
            <div className="flex flex-col justify-between gap-3 border-b border-white/10 pb-6 sm:flex-row sm:items-end">
              <div>
                <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#b8ff3b]">
                  <Sparkles className="h-3.5 w-3.5 text-[#00d26a]" />
                  Featured Campaigns
                </p>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
                  High-performing works for {client.name}
                </h2>
              </div>
              <span className="font-mono text-xs text-neutral-400">
                {featuredVideos.length} featured video
                {featuredVideos.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="mt-7 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featuredVideos.map((video) => (
                <FeaturedVideoCard
                  key={video.id}
                  video={video}
                  showClientLink={false}
                  dark
                />
              ))}
            </div>
          </section>
        )}

        {/* Filters & Search Bar */}
        <section className="mt-14">
          <div className="flex flex-col justify-between gap-4 border-b border-black/[0.06] pb-6 lg:flex-row lg:items-end">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6b7280]">
                Client Creative Archive
              </p>
              <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#0a0b0d] sm:text-3xl">
                Creative Works &amp; Deliverables ({filteredMedia.length})
              </h2>
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6b7280]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search posters, reels, campaigns..."
                className="w-full rounded-full border border-black/10 bg-white py-2.5 pl-10 pr-8 text-xs text-[#0a0b0d] placeholder:text-[#6b7280] focus:border-[#00d26a] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#6b7280] hover:bg-black/5"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {/* Media Type Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {MEDIA_FILTERS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSelectedMediaType(opt.value)}
                  className={cn(
                    'rounded-full px-3.5 py-1.5 text-[11px] font-medium transition-colors',
                    selectedMediaType === opt.value
                      ? 'bg-[#0a0b0d] text-[#b8ff3b]'
                      : 'border border-black/10 bg-white text-[#52525b] hover:text-[#0a0b0d]',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Category Filter Pills */}
            {availableCategories.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={cn(
                    'rounded-full px-3 py-1.5 text-[11px] font-medium transition-colors',
                    selectedCategory === 'all'
                      ? 'bg-[#00d26a] font-semibold text-[#0a0b0d]'
                      : 'bg-[#f3f4f6] text-[#52525b] hover:text-[#0a0b0d]',
                  )}
                >
                  All Categories
                </button>
                {availableCategories.map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => setSelectedCategory(cat.slug)}
                    className={cn(
                      'rounded-full px-3 py-1.5 text-[11px] font-medium transition-colors',
                      selectedCategory === cat.slug
                        ? 'bg-[#00d26a] font-semibold text-[#0a0b0d]'
                        : 'bg-[#f3f4f6] text-[#52525b] hover:text-[#0a0b0d]',
                    )}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Works Grid */}
          {filteredMedia.length > 0 ? (
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredMedia.map((item) => {
                if (item.media_type === 'video') {
                  return (
                    <FeaturedVideoCard
                      key={item.id}
                      video={item}
                      showClientLink={false}
                    />
                  )
                }

                return (
                  <article
                    key={item.id}
                    className="group flex flex-col justify-between overflow-hidden rounded-[24px] border border-black/[0.07] bg-white shadow-xs transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_20px_45px_-20px_rgba(10,11,13,0.22)]"
                  >
                    <button
                      type="button"
                      onClick={() => setLightboxItem(item)}
                      className="relative aspect-[4/5] w-full overflow-hidden bg-[#f3f4f6] text-left"
                    >
                      <ResponsiveImage
                        src={item.media_url}
                        alt={
                          item.alt_text ??
                          item.title ??
                          item.caption ??
                          `${client.name} creative work`
                        }
                        width={item.width}
                        height={item.height}
                        targetWidth={900}
                        quality={85}
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="absolute left-3.5 top-3.5 flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#0a0b0d]/85 px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-[#b8ff3b] backdrop-blur-sm">
                          <ImageIcon className="h-3 w-3" />
                          <span>{item.media_role}</span>
                        </span>
                        {item.category && (
                          <span className="rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-medium text-[#0a0b0d] backdrop-blur-sm">
                            {item.category.name}
                          </span>
                        )}
                      </div>
                    </button>

                    <div className="flex items-start justify-between gap-3 p-4">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-[#0a0b0d]">
                          {item.title || item.caption || `${client.name} ${item.media_role}`}
                        </h3>
                        {item.description && (
                          <p className="mt-1 line-clamp-2 text-xs text-[#6b7280]">
                            {item.description}
                          </p>
                        )}
                      </div>
                      {item.project && (
                        <Link
                          href={`/portfolio/${item.project.slug}`}
                          className="shrink-0 rounded-full border border-black/10 p-2 text-[#0a0b0d] hover:border-[#00d26a] hover:bg-[#00d26a]"
                          title={`Open case study: ${item.project.title}`}
                        >
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          ) : (
            <div className="mt-10 rounded-[24px] border border-dashed border-black/15 bg-white p-12 text-center">
              <p className="text-sm font-semibold text-[#0a0b0d]">
                No published works match this filter for {client.name}.
              </p>
              <p className="mt-1.5 text-xs text-[#6b7280]">
                Upload posters, branding visuals, or external video reels under{' '}
                {client.name} in Admin → Client Works.
              </p>
            </div>
          )}
        </section>

        {/* Linked Client Projects */}
        {projects.length > 0 && (
          <section className="mt-20 border-t border-black/[0.06] pt-14">
            <h2 className="text-2xl font-semibold tracking-tight text-[#0a0b0d] sm:text-3xl">
              Case Studies for {client.name}
            </h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {projects.map((project) => {
                const cover =
                  project.thumbnail_url ??
                  project.media.find((m) => m.media_type === 'image')?.media_url ??
                  project.media.find((m) => m.thumbnail_url)?.thumbnail_url ??
                  null
                const vidCount = project.media.filter(
                  (m) => m.media_type === 'video',
                ).length
                return (
                  <Link
                    key={project.id}
                    href={`/portfolio/${project.slug}`}
                    className="group overflow-hidden rounded-[22px] border border-black/[0.07] bg-white p-4 shadow-xs transition-transform hover:-translate-y-1"
                  >
                    <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-[#0a0b0d]">
                      {cover ? (
                        <ResponsiveImage
                          src={cover}
                          alt={project.title}
                          targetWidth={700}
                          quality={82}
                          sizes="400px"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center p-6 text-sm font-semibold text-white">
                          {project.title}
                        </div>
                      )}
                      {vidCount > 0 && (
                        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/80 px-2.5 py-1 text-[10px] font-medium text-[#b8ff3b]">
                          <Film className="h-3 w-3" />
                          <span>{vidCount} video{vidCount === 1 ? '' : 's'}</span>
                        </span>
                      )}
                    </div>
                    <div className="mt-3.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-[#0a0b0d] group-hover:text-[#00a854]">
                          {project.title}
                        </h3>
                        {project.category && (
                          <p className="truncate text-xs text-[#6b7280]">
                            {project.category.name}
                          </p>
                        )}
                      </div>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-[#6b7280]" />
                    </div>
                  </Link>
                )
              })}
            </div>
          </section>
        )}
      </main>

      {/* High-res Lightbox Modal for Posters & Graphic Designs */}
      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxItem(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[90vh] w-full max-w-4xl overflow-hidden rounded-3xl bg-[#12151c] text-white shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setLightboxItem(null)}
              aria-label="Close preview"
              className="absolute right-4 top-4 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full bg-black/70 text-white hover:bg-[#00d26a] hover:text-[#0a0b0d]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="max-h-[72vh] overflow-auto bg-[#0a0b0d]">
              <img
                src={lightboxItem.media_url}
                alt={
                  lightboxItem.alt_text ??
                  lightboxItem.title ??
                  client.name
                }
                className="mx-auto max-h-[72vh] w-auto object-contain"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 px-6 py-4">
              <div>
                <p className="text-sm font-semibold">
                  {lightboxItem.title ||
                    lightboxItem.caption ||
                    `${client.name} Work`}
                </p>
                {lightboxItem.description && (
                  <p className="mt-1 text-xs text-neutral-400">
                    {lightboxItem.description}
                  </p>
                )}
              </div>
              {lightboxItem.project && (
                <Link
                  href={`/portfolio/${lightboxItem.project.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#00d26a] px-4 py-2 text-xs font-semibold text-[#0a0b0d]"
                >
                  <span>Full Project Case</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      <SiteFooter siteSettings={siteSettings} />
    </div>
  )
}

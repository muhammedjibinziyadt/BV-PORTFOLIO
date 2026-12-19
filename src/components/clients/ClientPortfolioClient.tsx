'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Film,
  Image as ImageIcon,
  Maximize2,
  Play,
  X,
} from 'lucide-react'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { ResponsiveImage } from '@/components/portfolio/ResponsiveImage'
import { VideoEmbedPlayer } from '@/components/portfolio/VideoEmbedPlayer'
import { getVideoProviderLabel } from '@/lib/media/videoEmbed'
import type { ClientDetailData } from '@/lib/server/public.functions'
import type { ProjectMediaWithProject } from '@/lib/services/media.service'
import { cn } from '@/utils/cn'

type GalleryTab = 'all' | 'videos' | 'posters' | 'social' | 'other'

const GALLERY_TABS: Array<{ value: GalleryTab; label: string }> = [
  { value: 'all', label: 'All Works' },
  { value: 'videos', label: 'Videos' },
  { value: 'posters', label: 'Posters' },
  { value: 'social', label: 'Social Media Designs' },
  { value: 'other', label: 'Other Creative Works' },
]

function getInitials(name: string): string {
  return name
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

function classifyWorkTab(
  item: ProjectMediaWithProject,
): Exclude<GalleryTab, 'all'> {
  if (item.media_type === 'video') return 'videos'

  const catSlug = (item.category?.slug ?? '').toLowerCase()
  const catName = (item.category?.name ?? '').toLowerCase()

  if (
    item.media_role === 'poster' ||
    catSlug.includes('poster') ||
    catName.includes('poster')
  ) {
    return 'posters'
  }
  if (
    item.media_role === 'gallery' ||
    catSlug.includes('social') ||
    catName.includes('social')
  ) {
    return 'social'
  }
  return 'other'
}

function getTabBadgeLabel(tab: Exclude<GalleryTab, 'all'>, item: ProjectMediaWithProject): string {
  if (tab === 'videos') {
    return item.embed_provider
      ? getVideoProviderLabel(item.embed_provider)
      : 'Video'
  }
  if (tab === 'posters') return 'Poster'
  if (tab === 'social') return 'Social Media'
  return item.category?.name ?? 'Creative Work'
}

function getVideoAspectClass(item: ProjectMediaWithProject): string {
  if (
    item.embed_provider === 'instagram_reel' ||
    item.embed_provider === 'youtube_short'
  ) {
    return 'aspect-[9/16]'
  }
  if (item.embed_provider === 'instagram_post') {
    return 'aspect-[4/5]'
  }
  return 'aspect-video'
}

export function ClientPortfolioClient({ data }: { data: ClientDetailData }) {
  const { siteSettings, client, mediaItems } = data
  const [activeTab, setActiveTab] = useState<GalleryTab>('all')
  const [lightboxImageId, setLightboxImageId] = useState<string | null>(null)
  const [activeVideo, setActiveVideo] =
    useState<ProjectMediaWithProject | null>(null)

  const classifiedItems = useMemo(
    () =>
      mediaItems.map((item) => ({
        item,
        tab: classifyWorkTab(item),
      })),
    [mediaItems],
  )

  const counts = useMemo(() => {
    const map: Record<GalleryTab, number> = {
      all: classifiedItems.length,
      videos: 0,
      posters: 0,
      social: 0,
      other: 0,
    }
    for (const entry of classifiedItems) {
      map[entry.tab] += 1
    }
    return map
  }, [classifiedItems])

  const filteredEntries = useMemo(() => {
    if (activeTab === 'all') return classifiedItems
    return classifiedItems.filter((entry) => entry.tab === activeTab)
  }, [classifiedItems, activeTab])

  const imageEntries = useMemo(
    () => filteredEntries.filter((entry) => entry.item.media_type === 'image'),
    [filteredEntries],
  )

  const lightboxIndex = useMemo(
    () =>
      lightboxImageId
        ? imageEntries.findIndex((entry) => entry.item.id === lightboxImageId)
        : -1,
    [imageEntries, lightboxImageId],
  )

  const lightboxItem =
    lightboxIndex >= 0 ? imageEntries[lightboxIndex]?.item ?? null : null

  // Keyboard navigation for image lightbox & video modal
  useEffect(() => {
    if (!lightboxItem && !activeVideo) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxImageId(null)
        setActiveVideo(null)
        return
      }
      if (lightboxItem && imageEntries.length > 1) {
        if (e.key === 'ArrowRight') {
          const next = (lightboxIndex + 1) % imageEntries.length
          setLightboxImageId(imageEntries[next].item.id)
        } else if (e.key === 'ArrowLeft') {
          const prev =
            (lightboxIndex - 1 + imageEntries.length) % imageEntries.length
          setLightboxImageId(imageEntries[prev].item.id)
        }
      }
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [activeVideo, imageEntries, lightboxIndex, lightboxItem])

  if (!client) return null

  const hasImages = filteredEntries.some((entry) => entry.item.media_type === 'image')
  const useMasonry = hasImages && filteredEntries.length >= 5
  const activeTabLabel =
    GALLERY_TABS.find((t) => t.value === activeTab)?.label ?? 'Works'

  return (
    <div className="min-h-screen bg-[#fafafb] text-[#0a0b0d]">
      <SiteHeader brandName={siteSettings.brand_name} />

      <main
        id="main-content"
        className="mx-auto max-w-[1320px] px-4 pb-20 pt-5 sm:px-8 sm:pt-7"
      >
        {/* Minimal Single-Strip Direct Gallery Bar (Works start immediately above the fold) */}
        <div className="flex flex-col gap-4 border-b border-black/[0.06] pb-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/#client-portfolio-showcase"
              aria-label="Back to Explore Craft"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white text-[#0a0b0d] transition-colors hover:border-[#00d26a] hover:bg-[#0a0b0d] hover:text-[#b8ff3b] sm:h-9 sm:w-9"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>

            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-black/[0.08] bg-[#0a0b0d] text-white">
              {client.logo_url ? (
                <ResponsiveImage
                  src={client.logo_url}
                  alt={client.name}
                  targetWidth={160}
                  quality={86}
                  sizes="40px"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-mono text-xs font-semibold text-[#b8ff3b]">
                  {getInitials(client.name)}
                </span>
              )}
            </div>

            <div className="min-w-0">
              <h1 className="truncate text-lg font-semibold tracking-tight text-[#0a0b0d] sm:text-2xl">
                {client.name}
              </h1>
            </div>

            <span className="ml-1 shrink-0 rounded-full border border-black/[0.08] bg-white px-2.5 py-1 font-mono text-[10px] font-medium text-[#52525b]">
              {counts.all} {counts.all === 1 ? 'work' : 'works'}
            </span>
          </div>

          {/* Instant Category Switcher (Touch-friendly horizontal scroll on mobile) */}
          <nav
            aria-label="Creative work categories"
            className="-mx-4 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-4 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0 lg:pb-0"
          >
            {GALLERY_TABS.map((tab) => {
              const active = activeTab === tab.value
              const count = counts[tab.value]
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setActiveTab(tab.value)}
                  data-gallery-tab={tab.value}
                  aria-pressed={active}
                  className={cn(
                    'inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors sm:min-h-[34px]',
                    active
                      ? 'bg-[#0a0b0d] text-[#b8ff3b]'
                      : 'border border-black/10 bg-white text-[#52525b] hover:border-black/25 hover:text-[#0a0b0d]',
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      'font-mono text-[10px]',
                      active ? 'text-[#00d26a]' : 'text-[#9ca3af]',
                    )}
                  >
                    {count}
                  </span>
                </button>
              )
            })}
          </nav>
        </div>

        {/* Direct Creative Work Gallery (First Visible Content!) */}
        <section
          aria-label={`${client.name} creative works`}
          data-client-gallery="true"
          className="mt-6"
        >
          {filteredEntries.length > 0 ? (
            <div
              className={cn(
                useMasonry
                  ? 'columns-1 gap-5 sm:columns-2 lg:columns-3'
                  : 'grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
              )}
            >
              {filteredEntries.map(({ item, tab }, idx) => {
                const badgeLabel = getTabBadgeLabel(tab, item)
                const title =
                  item.title ||
                  item.caption ||
                  `${client.name} — ${badgeLabel}`

                if (item.media_type === 'video') {
                  const thumbSrc = item.thumbnail_url || null
                  const aspectClass = getVideoAspectClass(item)

                  return (
                    <article
                      key={item.id}
                      data-gallery-item="video"
                      className={cn(
                        'group overflow-hidden rounded-[22px] border border-black/[0.08] bg-[#0a0b0d] text-white shadow-xs transition-[transform,border-color] duration-300 hover:-translate-y-1 hover:border-[#00d26a]/60',
                        useMasonry && 'mb-5 break-inside-avoid',
                      )}
                    >
                      <button
                        type="button"
                        onClick={() => setActiveVideo(item)}
                        aria-label={`Play ${title}`}
                        data-play-video={item.id}
                        className={cn(
                          'relative block w-full overflow-hidden bg-[#0a0b0d] text-left',
                          aspectClass,
                        )}
                      >
                        {thumbSrc ? (
                          <ResponsiveImage
                            src={thumbSrc}
                            alt={title}
                            targetWidth={800}
                            quality={84}
                            priority={idx < 3}
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full w-full flex-col items-center justify-start bg-gradient-to-br from-[#0a0b0d] via-[#102018] to-[#063822] pt-16 sm:pt-14">
                            {client.logo_url ? (
                              <img
                                src={client.logo_url}
                                alt={client.name}
                                loading={idx < 4 ? 'eager' : 'lazy'}
                                decoding="async"
                                className="h-20 w-20 rounded-2xl object-cover opacity-85 ring-1 ring-white/15 shadow-lg"
                              />
                            ) : (
                              <Film className="h-10 w-10 text-[#00d26a]/70" />
                            )}
                          </div>
                        )}

                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-black/25" />

                        {/* Top Provider Pill */}
                        <div className="absolute left-3.5 top-3.5 inline-flex items-center gap-1.5 rounded-full bg-black/75 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-wider text-[#b8ff3b]">
                          <Film className="h-3 w-3 text-[#00d26a]" />
                          <span>{badgeLabel}</span>
                        </div>

                        {/* Play Control (positioned cleanly below logo when no thumbnail) */}
                        <span
                          className={cn(
                            'absolute left-1/2 inline-flex h-14 w-14 -translate-x-1/2 items-center justify-center rounded-full bg-[#00d26a] text-[#0a0b0d] shadow-xl transition-transform duration-300 group-hover:scale-110',
                            thumbSrc
                              ? 'top-1/2 -translate-y-1/2'
                              : 'top-[62%] -translate-y-1/2',
                          )}
                        >
                          <Play className="ml-0.5 h-6 w-6 fill-current" />
                        </span>

                        {/* Minimal Bottom Title */}
                        <div className="absolute inset-x-0 bottom-0 p-4">
                          <p className="truncate text-sm font-semibold text-white">
                            {title}
                          </p>
                        </div>
                      </button>
                    </article>
                  )
                }

                return (
                  <article
                    key={item.id}
                    data-gallery-item="image"
                    className={cn(
                      'group overflow-hidden rounded-[22px] border border-black/[0.08] bg-white shadow-xs transition-[transform,border-color] duration-300 hover:-translate-y-1 hover:border-[#00d26a]/60',
                      useMasonry && 'mb-5 break-inside-avoid',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setLightboxImageId(item.id)}
                      aria-label={`View ${title}`}
                      data-open-lightbox={item.id}
                      className="relative block w-full overflow-hidden bg-[#f3f4f6] text-left"
                    >
                      <ResponsiveImage
                        src={item.media_url}
                        alt={item.alt_text ?? title}
                        width={item.width}
                        height={item.height}
                        targetWidth={960}
                        quality={86}
                        priority={idx < 3}
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="h-auto w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />

                      <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-[#0a0b0d]/85 px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-wider text-[#b8ff3b]">
                        <ImageIcon className="h-3 w-3 text-[#00d26a]" />
                        <span>{badgeLabel}</span>
                      </span>

                      <span className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                        <Maximize2 className="h-3.5 w-3.5" />
                      </span>
                    </button>

                    {(item.title || item.caption) && (
                      <div className="px-4 py-3">
                        <h2 className="truncate text-sm font-semibold text-[#0a0b0d]">
                          {item.title || item.caption}
                        </h2>
                      </div>
                    )}
                  </article>
                )
              })}
            </div>
          ) : (
            <div className="mt-4 flex min-h-[340px] flex-col items-center justify-center rounded-[24px] border border-dashed border-black/15 bg-white px-6 py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f3f4f6] text-[#0a0b0d]">
                {activeTab === 'videos' ? (
                  <Film className="h-5 w-5 text-[#00a854]" />
                ) : (
                  <ImageIcon className="h-5 w-5 text-[#00a854]" />
                )}
              </div>
              <p className="mt-4 text-sm font-semibold text-[#0a0b0d]">
                {counts.all === 0
                  ? `No creative works published yet for ${client.name}.`
                  : `No ${activeTabLabel.toLowerCase()} for ${client.name}.`}
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                {activeTab !== 'all' && counts.all > 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('all')}
                    className="inline-flex min-h-[40px] items-center rounded-full bg-[#0a0b0d] px-4 py-2 text-xs font-semibold text-[#b8ff3b] transition-colors hover:bg-[#00d26a] hover:text-[#0a0b0d]"
                  >
                    Show All Works ({counts.all})
                  </button>
                )}
                <Link
                  href="/#client-portfolio-showcase"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-black/12 bg-white px-4 py-2 text-xs font-medium text-[#0a0b0d] transition-colors hover:border-black/30"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Explore Craft</span>
                </Link>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Responsive Video Player Modal (loads official embed lazily ONLY on click) */}
      {activeVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeVideo.title || `${client.name} video player`}
          data-video-modal="true"
          onClick={() => setActiveVideo(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92vh] w-full max-w-[390px] overflow-y-auto rounded-[24px] border border-white/15 bg-[#0c0e12] p-3 text-white shadow-2xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
              <p className="truncate text-xs font-semibold text-white">
                {activeVideo.title || activeVideo.caption || `${client.name} Video`}
              </p>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                aria-label="Close video player"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-[#00d26a] hover:text-[#0a0b0d]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <VideoEmbedPlayer
              media={activeVideo}
              dark
              autoActivate
              unloadOffscreen={false}
              className="rounded-2xl border border-white/10"
            />
          </div>
        </div>
      )}

      {/* High-Resolution Image Lightbox with Prev / Next Controls */}
      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.title || `${client.name} image viewer`}
          data-image-lightbox="true"
          onClick={() => setLightboxImageId(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-3 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-[24px] border border-white/15 bg-[#0c0e12] text-white shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setLightboxImageId(null)}
              aria-label="Close preview"
              className="absolute right-3 top-3 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full bg-black/75 text-white transition-colors hover:bg-[#00d26a] hover:text-[#0a0b0d]"
            >
              <X className="h-4 w-4" />
            </button>

            {imageEntries.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const prev =
                      (lightboxIndex - 1 + imageEntries.length) %
                      imageEntries.length
                    setLightboxImageId(imageEntries[prev].item.id)
                  }}
                  aria-label="Previous image"
                  className="absolute left-3 top-1/2 z-20 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/75 text-white transition-colors hover:bg-[#00d26a] hover:text-[#0a0b0d]"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = (lightboxIndex + 1) % imageEntries.length
                    setLightboxImageId(imageEntries[next].item.id)
                  }}
                  aria-label="Next image"
                  className="absolute right-3 top-1/2 z-20 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/75 text-white transition-colors hover:bg-[#00d26a] hover:text-[#0a0b0d]"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            <div className="flex flex-1 items-center justify-center overflow-auto bg-[#0a0b0d] p-2 sm:p-4">
              <img
                src={lightboxItem.media_url}
                alt={lightboxItem.alt_text ?? lightboxItem.title ?? client.name}
                className="max-h-[76vh] w-auto max-w-full rounded-xl object-contain"
              />
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-white/10 px-5 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {lightboxItem.title ||
                    lightboxItem.caption ||
                    `${client.name} Work`}
                </p>
                {lightboxItem.category && (
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#00d26a]">
                    {lightboxItem.category.name}
                  </p>
                )}
              </div>
              {imageEntries.length > 1 && (
                <span className="shrink-0 font-mono text-[11px] text-neutral-400">
                  {lightboxIndex + 1} / {imageEntries.length}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      <SiteFooter siteSettings={siteSettings} />
    </div>
  )
}

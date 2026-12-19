'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Film,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Play,
  X,
} from 'lucide-react'
import { ResponsiveImage } from './ResponsiveImage'
import { VideoEmbedPlayer } from './VideoEmbedPlayer'
import { getVideoProviderLabel } from '@/lib/media/videoEmbed'
import type { ProjectMediaWithProject } from '@/lib/services/media.service'
import { cn } from '@/utils/cn'

type GlobalFilterTab = 'all' | 'videos' | 'posters' | 'images' | 'other'

const GLOBAL_FILTER_TABS: Array<{ value: GlobalFilterTab; label: string }> = [
  { value: 'all', label: 'All Works' },
  { value: 'videos', label: 'Videos' },
  { value: 'posters', label: 'Posters' },
  { value: 'images', label: 'Images' },
  { value: 'other', label: 'Other Works' },
]

const PAGE_STEP = 12

function classifyGlobalMedia(
  item: ProjectMediaWithProject,
): Exclude<GlobalFilterTab, 'all'> {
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
    item.media_role === 'thumbnail' ||
    catSlug.includes('social') ||
    catName.includes('social') ||
    catSlug.includes('image') ||
    catName.includes('image')
  ) {
    return 'images'
  }
  return 'other'
}

function getMediaTypeLabel(
  tab: Exclude<GlobalFilterTab, 'all'>,
  item: ProjectMediaWithProject,
): string {
  if (tab === 'videos') {
    return item.embed_provider
      ? getVideoProviderLabel(item.embed_provider)
      : 'Video'
  }
  if (tab === 'posters') return 'Poster'
  if (tab === 'images') return 'Image'
  return item.category?.name ?? 'Other Work'
}

export function GlobalWorkGallery({
  items,
}: {
  items: ProjectMediaWithProject[]
}) {
  const [activeTab, setActiveTab] = useState<GlobalFilterTab>('all')
  const [visibleLimit, setVisibleLimit] = useState(PAGE_STEP)
  const [activeVideo, setActiveVideo] =
    useState<ProjectMediaWithProject | null>(null)
  const [lightboxImageId, setLightboxImageId] = useState<string | null>(null)

  const classified = useMemo(
    () => items.map((item) => ({ item, tab: classifyGlobalMedia(item) })),
    [items],
  )

  const counts = useMemo(() => {
    const map: Record<GlobalFilterTab, number> = {
      all: classified.length,
      videos: 0,
      posters: 0,
      images: 0,
      other: 0,
    }
    for (const entry of classified) {
      map[entry.tab] += 1
    }
    return map
  }, [classified])

  const filtered = useMemo(() => {
    if (activeTab === 'all') return classified
    return classified.filter((entry) => entry.tab === activeTab)
  }, [classified, activeTab])

  const visibleEntries = useMemo(
    () => filtered.slice(0, visibleLimit),
    [filtered, visibleLimit],
  )

  const remainingCount = Math.max(0, filtered.length - visibleEntries.length)

  const lightboxPool = useMemo(
    () => filtered.filter((entry) => entry.item.media_type === 'image'),
    [filtered],
  )

  const lightboxIndex = useMemo(
    () =>
      lightboxImageId
        ? lightboxPool.findIndex((entry) => entry.item.id === lightboxImageId)
        : -1,
    [lightboxPool, lightboxImageId],
  )

  const lightboxItem =
    lightboxIndex >= 0 ? lightboxPool[lightboxIndex]?.item ?? null : null

  useEffect(() => {
    setVisibleLimit(PAGE_STEP)
  }, [activeTab])

  useEffect(() => {
    if (!lightboxItem && !activeVideo) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxImageId(null)
        setActiveVideo(null)
        return
      }
      if (lightboxItem && lightboxPool.length > 1) {
        if (e.key === 'ArrowRight') {
          const next = (lightboxIndex + 1) % lightboxPool.length
          setLightboxImageId(lightboxPool[next].item.id)
        } else if (e.key === 'ArrowLeft') {
          const prev =
            (lightboxIndex - 1 + lightboxPool.length) % lightboxPool.length
          setLightboxImageId(lightboxPool[prev].item.id)
        }
      }
    }

    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [activeVideo, lightboxIndex, lightboxItem, lightboxPool])

  if (items.length === 0) return null

  const activeLabel =
    GLOBAL_FILTER_TABS.find((t) => t.value === activeTab)?.label ?? 'Works'

  return (
    <div
      id="global-work-showcase"
      data-global-showcase="true"
      className="mx-auto mt-12 max-w-[1320px] scroll-mt-24 border-t border-black/[0.08] px-5 pt-10 sm:mt-14 sm:px-8 sm:pt-12"
    >
      {/* Header + Unified Media Filter Bar */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b7280] sm:text-[11px]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
            <span>All Clients &bull; Unified Media Showcase</span>
          </p>
          <h3 className="mt-2 text-2xl font-semibold tracking-[-0.025em] text-[#0a0b0d] sm:text-3xl">
            Browse every creative work.
          </h3>
        </div>

        <nav
          aria-label="Global media filters"
          className="-mx-5 flex flex-nowrap items-center gap-1.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0 lg:pb-0"
        >
          {GLOBAL_FILTER_TABS.map((tab) => {
            const active = activeTab === tab.value
            const count = counts[tab.value]
            return (
              <button
                key={tab.value}
                type="button"
                onClick={() => setActiveTab(tab.value)}
                data-global-filter={tab.value}
                aria-pressed={active}
                className={cn(
                  'inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-xs font-medium transition-colors sm:min-h-[36px]',
                  active
                    ? 'bg-[#0a0b0d] text-[#b8ff3b]'
                    : 'border border-black/10 bg-white text-[#52525b] hover:border-[#00d26a]/60 hover:text-[#0a0b0d]',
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

      {/* Responsive Unified Gallery Grid */}
      {visibleEntries.length > 0 ? (
        <>
          <div className="mt-7 grid grid-cols-2 gap-3.5 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
            {visibleEntries.map(({ item, tab }) => {
              const typeLabel = getMediaTypeLabel(tab, item)
              const clientName = item.client?.name ?? 'Betroverse'
              const clientHref = item.client?.slug
                ? `/clients/${item.client.slug}`
                : null
              const workTitle = item.title || item.caption || null
              const altText =
                item.alt_text ?? workTitle ?? `${clientName} ${typeLabel}`

              if (item.media_type === 'video') {
                const thumbSrc = item.thumbnail_url || null
                return (
                  <article
                    key={item.id}
                    data-global-item="video"
                    data-global-client={clientName}
                    className="group flex flex-col overflow-hidden rounded-[18px] border border-black/[0.08] bg-[#0a0b0d] text-white shadow-xs transition-[transform,border-color] duration-300 hover:-translate-y-1 hover:border-[#00d26a]/60 sm:rounded-[22px]"
                  >
                    <button
                      type="button"
                      onClick={() => setActiveVideo(item)}
                      aria-label={`Play ${workTitle || clientName} video`}
                      data-global-play-video={item.id}
                      className="relative aspect-[4/5] w-full overflow-hidden bg-[#0a0b0d] text-left"
                    >
                      {thumbSrc ? (
                        <ResponsiveImage
                          src={thumbSrc}
                          alt={altText}
                          targetWidth={640}
                          quality={82}
                          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full flex-col items-center justify-start bg-gradient-to-br from-[#0a0b0d] via-[#102018] to-[#063822] pt-10 sm:pt-12">
                          {item.client?.logo_url ? (
                            <img
                              src={item.client.logo_url}
                              alt={clientName}
                              loading="lazy"
                              decoding="async"
                              className="h-14 w-14 rounded-xl object-cover opacity-85 ring-1 ring-white/15 sm:h-16 sm:w-16"
                            />
                          ) : (
                            <Film className="h-8 w-8 text-[#00d26a]/70" />
                          )}
                        </div>
                      )}

                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-black/20" />

                      <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-black/80 px-2 py-0.5 font-mono text-[9px] font-medium uppercase tracking-wider text-[#b8ff3b] sm:left-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-[10px]">
                        <Film className="h-2.5 w-2.5 text-[#00d26a] sm:h-3 sm:w-3" />
                        <span>{typeLabel}</span>
                      </span>

                      <span
                        className={cn(
                          'absolute left-1/2 inline-flex h-11 w-11 -translate-x-1/2 items-center justify-center rounded-full bg-[#00d26a] text-[#0a0b0d] shadow-lg transition-transform duration-300 group-hover:scale-110 sm:h-12 sm:w-12',
                          thumbSrc
                            ? 'top-1/2 -translate-y-1/2'
                            : 'top-[62%] -translate-y-1/2',
                        )}
                      >
                        <Play className="ml-0.5 h-5 w-5 fill-current" />
                      </span>
                    </button>

                    <div className="flex flex-1 flex-col justify-start gap-0.5 p-3 sm:p-3.5">
                      {clientHref ? (
                        <Link
                          href={clientHref}
                          prefetch={false}
                          className="truncate text-[11px] font-semibold text-[#b8ff3b] hover:underline sm:text-xs"
                        >
                          {clientName}
                        </Link>
                      ) : (
                        <p className="truncate text-[11px] font-semibold text-[#b8ff3b] sm:text-xs">
                          {clientName}
                        </p>
                      )}
                      {workTitle && (
                        <p className="truncate text-[11px] text-neutral-300">
                          {workTitle}
                        </p>
                      )}
                    </div>
                  </article>
                )
              }

              return (
                <article
                  key={item.id}
                  data-global-item={tab}
                  data-global-client={clientName}
                  className="group flex flex-col overflow-hidden rounded-[18px] border border-black/[0.08] bg-white shadow-xs transition-[transform,border-color] duration-300 hover:-translate-y-1 hover:border-[#00d26a]/60 sm:rounded-[22px]"
                >
                  <button
                    type="button"
                    onClick={() => setLightboxImageId(item.id)}
                    aria-label={`View ${altText}`}
                    data-global-open-image={item.id}
                    className="relative aspect-[4/5] w-full overflow-hidden bg-[#f3f4f6] text-left"
                  >
                    <ResponsiveImage
                      src={item.media_url}
                      alt={altText}
                      width={item.width}
                      height={item.height}
                      targetWidth={640}
                      quality={82}
                      sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />

                    <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[#0a0b0d]/85 px-2 py-0.5 font-mono text-[9px] font-medium uppercase tracking-wider text-[#b8ff3b] sm:left-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-[10px]">
                      {tab === 'other' ? (
                        <Layers className="h-2.5 w-2.5 text-[#00d26a] sm:h-3 sm:w-3" />
                      ) : (
                        <ImageIcon className="h-2.5 w-2.5 text-[#00d26a] sm:h-3 sm:w-3" />
                      )}
                      <span>{typeLabel}</span>
                    </span>

                    <span className="absolute right-2.5 top-2.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 sm:right-3 sm:top-3 sm:h-8 sm:w-8">
                      <Maximize2 className="h-3.5 w-3.5" />
                    </span>
                  </button>

                  <div className="flex flex-1 flex-col justify-start gap-0.5 p-3 sm:p-3.5">
                    {clientHref ? (
                      <Link
                        href={clientHref}
                        prefetch={false}
                        className="truncate text-[11px] font-semibold text-[#0a0b0d] hover:text-[#00a854] sm:text-xs"
                      >
                        {clientName}
                      </Link>
                    ) : (
                      <p className="truncate text-[11px] font-semibold text-[#0a0b0d] sm:text-xs">
                        {clientName}
                      </p>
                    )}
                    {workTitle && (
                      <p className="truncate text-[11px] text-[#6b7280]">
                        {workTitle}
                      </p>
                    )}
                  </div>
                </article>
              )
            })}
          </div>

          {remainingCount > 0 && (
            <div className="mt-8 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleLimit((prev) => prev + PAGE_STEP)}
                data-global-load-more="true"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-black/15 bg-white px-6 py-2.5 text-xs font-semibold text-[#0a0b0d] transition-colors hover:border-[#00d26a] hover:bg-[#0a0b0d] hover:text-[#b8ff3b]"
              >
                <span>Load More Works</span>
                <span className="font-mono text-[10px] opacity-70">
                  ({remainingCount} more)
                </span>
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="mt-7 rounded-[22px] border border-dashed border-black/15 bg-white px-6 py-12 text-center">
          <p className="text-sm font-semibold text-[#0a0b0d]">
            No published {activeLabel.toLowerCase()} yet.
          </p>
          <p className="mt-1 text-xs text-[#6b7280]">
            Upload works under any client in Admin &rarr; Client Works to display them here automatically.
          </p>
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className="mt-4 inline-flex min-h-[38px] items-center rounded-full bg-[#0a0b0d] px-4 py-2 text-xs font-semibold text-[#b8ff3b] hover:bg-[#00d26a] hover:text-[#0a0b0d]"
          >
            Show All Works ({counts.all})
          </button>
        </div>
      )}

      {/* Video Player Modal (lazy-loaded embed strictly on click) */}
      {activeVideo && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeVideo.title || `${activeVideo.client?.name ?? 'Client'} video`}
          data-global-video-modal="true"
          onClick={() => setActiveVideo(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-h-[92vh] w-full max-w-[390px] overflow-y-auto rounded-[24px] border border-white/15 bg-[#0c0e12] p-3 text-white shadow-2xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-white">
                  {activeVideo.client?.name ?? 'Betroverse'}
                </p>
                {(activeVideo.title || activeVideo.caption) && (
                  <p className="truncate text-[10px] text-neutral-400">
                    {activeVideo.title || activeVideo.caption}
                  </p>
                )}
              </div>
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

      {/* High-Res Lightbox Viewer for Posters, Images & Other Works */}
      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.title || 'Creative work preview'}
          data-global-image-lightbox="true"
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

            {lightboxPool.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const prev =
                      (lightboxIndex - 1 + lightboxPool.length) %
                      lightboxPool.length
                    setLightboxImageId(lightboxPool[prev].item.id)
                  }}
                  aria-label="Previous artwork"
                  className="absolute left-3 top-1/2 z-20 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/75 text-white transition-colors hover:bg-[#00d26a] hover:text-[#0a0b0d]"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = (lightboxIndex + 1) % lightboxPool.length
                    setLightboxImageId(lightboxPool[next].item.id)
                  }}
                  aria-label="Next artwork"
                  className="absolute right-3 top-1/2 z-20 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/75 text-white transition-colors hover:bg-[#00d26a] hover:text-[#0a0b0d]"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}

            <div className="flex flex-1 items-center justify-center overflow-auto bg-[#0a0b0d] p-2 sm:p-4">
              <img
                src={lightboxItem.media_url}
                alt={
                  lightboxItem.alt_text ??
                  lightboxItem.title ??
                  lightboxItem.client?.name ??
                  'Creative work'
                }
                className="max-h-[76vh] w-auto max-w-full rounded-xl object-contain"
              />
            </div>

            <div className="flex items-center justify-between gap-4 border-t border-white/10 px-5 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {lightboxItem.client?.name ?? 'Betroverse'}
                </p>
                {(lightboxItem.title || lightboxItem.caption) && (
                  <p className="truncate text-xs text-neutral-400">
                    {lightboxItem.title || lightboxItem.caption}
                  </p>
                )}
              </div>
              <span className="shrink-0 font-mono text-[11px] text-neutral-400">
                {lightboxIndex + 1} / {lightboxPool.length}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

'use client'

import Link from 'next/link'
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Film,
  Image as ImageIcon,
  RotateCw,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { GlobalWorkGallery } from './GlobalWorkGallery'
import { ResponsiveImage } from './ResponsiveImage'
import type { ProjectMediaWithProject } from '@/lib/services/media.service'
import type { ClientWithStats, ProjectWithRelations } from '@/types/database'
import { cn } from '@/utils/cn'

interface HangingFlipCardsProps {
  clients?: ClientWithStats[]
  projects?: ProjectWithRelations[]
  globalMedia?: ProjectMediaWithProject[]
}

interface ShowcaseCardItem {
  id: string
  caseCode: string
  title: string
  clientName: string
  categoryLabel: string
  description: string
  services: string[]
  coverUrl: string | null
  isLogoFallback: boolean
  detailHref: string
  mediaCount: number
  videoCount: number
  imageCount: number
  featuredVideosCount: number
}

const CARD_TILTS = [
  'rotate-[-2deg] translate-y-2',
  'rotate-[1.4deg] -translate-y-1',
  'rotate-[-1.2deg] translate-y-2.5',
  'rotate-[2deg] translate-y-0',
]

const DISCIPLINE_FALLBACKS: ShowcaseCardItem[] = [
  {
    id: 'fallback-1',
    caseCode: '#01',
    title: 'Brand Identity',
    clientName: 'Betroverse Studio',
    categoryLabel: 'Visual Systems & Direction',
    description:
      'Distinctive visual identities engineered for clarity, recall, and cross-platform consistency.',
    services: ['Identity', 'Typography', 'Guidelines'],
    coverUrl: null,
    isLogoFallback: false,
    detailHref: '/portfolio',
    mediaCount: 0,
    videoCount: 0,
    imageCount: 0,
    featuredVideosCount: 0,
  },
  {
    id: 'fallback-2',
    caseCode: '#02',
    title: 'Digital Showcase',
    clientName: 'Betroverse Studio',
    categoryLabel: 'Web & Interactive Craft',
    description:
      'Editorial digital experiences built with modern interactions and responsive precision.',
    services: ['Architecture', 'Motion', 'Frontend'],
    coverUrl: null,
    isLogoFallback: false,
    detailHref: '/portfolio',
    mediaCount: 0,
    videoCount: 0,
    imageCount: 0,
    featuredVideosCount: 0,
  },
  {
    id: 'fallback-3',
    caseCode: '#03',
    title: 'Campaign Films',
    clientName: 'Betroverse Studio',
    categoryLabel: 'Reels & Social Direction',
    description:
      'Short-form visual storytelling designed to hold attention across social channels.',
    services: ['Storyboarding', 'Reels', 'Production'],
    coverUrl: null,
    isLogoFallback: false,
    detailHref: '/portfolio',
    mediaCount: 0,
    videoCount: 0,
    imageCount: 0,
    featuredVideosCount: 0,
  },
  {
    id: 'fallback-4',
    caseCode: '#04',
    title: 'Art Direction',
    clientName: 'Betroverse Studio',
    categoryLabel: 'Photography & Lookbooks',
    description:
      'Cohesive visual worlds uniting product, space, and narrative into memorable frames.',
    services: ['Set Direction', 'Styling', 'Grading'],
    coverUrl: null,
    isLogoFallback: false,
    detailHref: '/portfolio',
    mediaCount: 0,
    videoCount: 0,
    imageCount: 0,
    featuredVideosCount: 0,
  },
]

function buildShowcaseItems(
  clients: ClientWithStats[],
  projects: ProjectWithRelations[],
): ShowcaseCardItem[] {
  const items: ShowcaseCardItem[] = []
  const usedProjectIds = new Set<string>()

  const projectsByClientId = new Map<string, ProjectWithRelations[]>()
  const projectsByName = new Map<string, ProjectWithRelations[]>()
  for (const project of projects) {
    if (project.client_id) {
      const list = projectsByClientId.get(project.client_id) ?? []
      list.push(project)
      projectsByClientId.set(project.client_id, list)
    }
    if (project.client_name) {
      const key = project.client_name.trim().toLowerCase()
      const list = projectsByName.get(key) ?? []
      list.push(project)
      projectsByName.set(key, list)
    }
  }

  for (const client of clients) {
    const lowerName = client.name.trim().toLowerCase()
    const matchedProjects = Array.from(
      new Set([
        ...(projectsByClientId.get(client.id) ?? []),
        ...(projectsByName.get(lowerName) ?? []),
      ]),
    )
    for (const p of matchedProjects) usedProjectIds.add(p.id)

    const allMedia = matchedProjects.flatMap((p) => p.media ?? [])
    const videoMedia = allMedia.filter((m) => m.media_type === 'video')
    const imageMedia = allMedia.filter((m) => m.media_type === 'image')
    const primaryProject = matchedProjects[0] ?? null

    const projectThumb =
      matchedProjects.find((p) => p.thumbnail_url)?.thumbnail_url ?? null
    const firstImageUrl = imageMedia[0]?.media_url ?? null
    const firstVideoThumb =
      videoMedia.find((m) => m.thumbnail_url)?.thumbnail_url ?? null
    const clientCover =
      client.cover_image_url && client.cover_image_url !== client.logo_url
        ? client.cover_image_url
        : null

    const nonLogoCover =
      projectThumb ?? firstImageUrl ?? firstVideoThumb ?? clientCover
    const coverUrl = nonLogoCover ?? client.logo_url ?? null
    const isLogoFallback = !nonLogoCover && Boolean(client.logo_url)

    const servicesRaw =
      client.work_categories && client.work_categories.length > 0
        ? client.work_categories
        : client.resolved_categories && client.resolved_categories.length > 0
          ? client.resolved_categories
          : primaryProject?.category?.name
            ? [primaryProject.category.name]
            : ['Creative Direction', 'Brand Showcase']

    const categoryLabel =
      client.industry ??
      primaryProject?.category?.name ??
      primaryProject?.project_type ??
      servicesRaw[0] ??
      'Agency Case'

    const description =
      client.short_description ||
      primaryProject?.description ||
      'Creative direction, visual campaigns, and studio deliverables crafted by Betroverse.'

    const mediaCount = Math.max(allMedia.length, client.published_media_count ?? 0)

    items.push({
      id: client.id,
      caseCode: `#${String(items.length + 1).padStart(2, '0')}`,
      title: client.name,
      clientName: client.name,
      categoryLabel,
      description,
      services: servicesRaw.slice(0, 4),
      coverUrl,
      isLogoFallback,
      detailHref: `/clients/${client.slug}`,
      mediaCount,
      videoCount: videoMedia.length,
      imageCount: imageMedia.length,
      featuredVideosCount: client.featured_videos_count ?? 0,
    })
  }

  // Include any published projects not yet linked to an active client record
  for (const project of projects) {
    if (usedProjectIds.has(project.id)) continue
    const media = project.media ?? []
    const videoMedia = media.filter((m) => m.media_type === 'video')
    const imageMedia = media.filter((m) => m.media_type === 'image')
    const nonLogoCover =
      project.thumbnail_url ??
      imageMedia[0]?.media_url ??
      videoMedia.find((m) => m.thumbnail_url)?.thumbnail_url ??
      null
    const coverUrl = nonLogoCover ?? project.client?.logo_url ?? null
    const isLogoFallback = !nonLogoCover && Boolean(project.client?.logo_url)

    const services =
      project.client?.work_categories && project.client.work_categories.length > 0
        ? project.client.work_categories.slice(0, 4)
        : [
            project.category?.name,
            project.project_type !== project.category?.name
              ? project.project_type
              : null,
          ].filter((v): v is string => Boolean(v))

    items.push({
      id: project.id,
      caseCode: `#${String(items.length + 1).padStart(2, '0')}`,
      title: project.client?.name ?? project.title,
      clientName: project.client?.name ?? project.client_name ?? project.title,
      categoryLabel:
        project.client?.industry ??
        project.category?.name ??
        project.project_type ??
        'Agency Case',
      description:
        project.description ||
        project.client?.short_description ||
        'Full project case study with creative direction and studio deliverables.',
      services: services.length > 0 ? services : ['Creative Direction'],
      coverUrl,
      isLogoFallback,
      detailHref: project.client?.slug
        ? `/clients/${project.client.slug}`
        : `/portfolio/${project.slug}`,
      mediaCount: media.length,
      videoCount: videoMedia.length,
      imageCount: imageMedia.length,
      featuredVideosCount: 0,
    })
  }

  return items
}

function buildMediaBadgeText(item: ShowcaseCardItem): string | null {
  if (item.videoCount > 0 && item.imageCount > 0) {
    return `${item.videoCount} ${item.videoCount === 1 ? 'Reel' : 'Reels'} · ${item.imageCount} ${item.imageCount === 1 ? 'Photo' : 'Photos'}`
  }
  if (item.videoCount > 0) {
    return `${item.videoCount} ${item.videoCount === 1 ? 'Reel' : 'Reels'}`
  }
  if (item.imageCount > 0) {
    return `${item.imageCount} ${item.imageCount === 1 ? 'Visual' : 'Visuals'}`
  }
  if (item.mediaCount > 0) {
    return `${item.mediaCount} ${item.mediaCount === 1 ? 'Asset' : 'Assets'}`
  }
  return null
}

export function HangingFlipCards({
  clients = [],
  projects = [],
  globalMedia = [],
}: HangingFlipCardsProps) {
  const sectionRef = useRef<HTMLElement | null>(null)
  const trackRef = useRef<HTMLDivElement | null>(null)
  const dragStateRef = useRef<{
    active: boolean
    pointerId: number | null
    startX: number
    startY: number
    startScrollLeft: number
    lastX: number
    lastTime: number
    velocity: number
    moved: boolean
    pointerType: string
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startScrollLeft: 0,
    lastX: 0,
    lastTime: 0,
    velocity: 0,
    moved: false,
    pointerType: '',
  })
  const suppressClickUntilRef = useRef(0)
  const inertiaRafRef = useRef(0)
  const autoFlipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const centeredIdRef = useRef<string | null>(null)
  const manualClosedIdRef = useRef<string | null>(null)

  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [tappedId, setTappedId] = useState<string | null>(null)
  const [autoFlippedId, setAutoFlippedId] = useState<string | null>(null)
  const [isMobileAutoMode, setIsMobileAutoMode] = useState(false)
  const [isSectionVisible, setIsSectionVisible] = useState(false)
  const [isDragging, setIsDragging] = useState(false)
  const [scrollState, setScrollState] = useState({
    canPrev: false,
    canNext: true,
    progress: 0,
    visibleIndex: 1,
  })

  const items = useMemo(() => {
    const built = buildShowcaseItems(clients, projects)
    return built.length > 0 ? built : DISCIPLINE_FALLBACKS
  }, [clients, projects])

  const totalCount = items.length
  const totalFormatted = String(totalCount).padStart(2, '0')

  // Enable gentle automatic center-card flip on touch/no-hover devices and mobile viewports (desktop uses hover)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return
    const hoverQuery = window.matchMedia('(hover: hover) and (pointer: fine)')
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const syncMode = () => {
      const noHover = !hoverQuery.matches
      const isNarrowMobile = window.innerWidth < 768
      const next = (noHover || isNarrowMobile) && !motionQuery.matches
      setIsMobileAutoMode(next)
      if (!next) setAutoFlippedId(null)
    }
    syncMode()
    window.addEventListener('resize', syncMode, { passive: true })
    hoverQuery.addEventListener?.('change', syncMode)
    motionQuery.addEventListener?.('change', syncMode)
    return () => {
      window.removeEventListener('resize', syncMode)
      hoverQuery.removeEventListener?.('change', syncMode)
      motionQuery.removeEventListener?.('change', syncMode)
    }
  }, [])

  // Track vertical visibility so mobile auto-flip runs only while section is actually on screen
  useEffect(() => {
    const sec = sectionRef.current
    if (!sec || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (entry) {
          setIsSectionVisible(entry.isIntersecting)
          if (!entry.isIntersecting) {
            if (autoFlipTimerRef.current) {
              clearTimeout(autoFlipTimerRef.current)
              autoFlipTimerRef.current = null
            }
            setAutoFlippedId(null)
          }
        }
      },
      { threshold: 0.2 },
    )
    io.observe(sec)
    return () => io.disconnect()
  }, [])

  const scheduleMobileCenterFlip = useCallback(() => {
    if (!isMobileAutoMode || !isSectionVisible) return
    const el = trackRef.current
    if (!el) return

    const trackRect = el.getBoundingClientRect()
    const centerLine = trackRect.left + trackRect.width / 2
    const nodes = Array.from(el.querySelectorAll<HTMLElement>('[data-flip-card]'))

    let bestId: string | null = null
    let bestDist = Number.POSITIVE_INFINITY
    for (const node of nodes) {
      const r = node.getBoundingClientRect()
      const dist = Math.abs(r.left + r.width / 2 - centerLine)
      if (dist < bestDist) {
        bestDist = dist
        bestId = node.getAttribute('data-item-id')
      }
    }

    if (bestId !== centeredIdRef.current) {
      centeredIdRef.current = bestId
      manualClosedIdRef.current = null
      setTappedId(null)
      setAutoFlippedId(null)
    }

    if (autoFlipTimerRef.current) {
      clearTimeout(autoFlipTimerRef.current)
      autoFlipTimerRef.current = null
    }

    if (!bestId || manualClosedIdRef.current === bestId) return

    autoFlipTimerRef.current = setTimeout(() => {
      if (manualClosedIdRef.current !== bestId) {
        setAutoFlippedId(bestId)
      }
    }, 650)
  }, [isMobileAutoMode, isSectionVisible])

  useEffect(() => {
    if (isMobileAutoMode && isSectionVisible) {
      scheduleMobileCenterFlip()
    }
    return () => {
      if (autoFlipTimerRef.current) {
        clearTimeout(autoFlipTimerRef.current)
        autoFlipTimerRef.current = null
      }
    }
  }, [isMobileAutoMode, isSectionVisible, scheduleMobileCenterFlip])

  const cancelInertia = useCallback(() => {
    if (inertiaRafRef.current) {
      window.cancelAnimationFrame(inertiaRafRef.current)
      inertiaRafRef.current = 0
    }
  }, [])

  const updateScrollState = useCallback(() => {
    const el = trackRef.current
    if (!el) return
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth)
    const left = el.scrollLeft
    const progress = maxScroll > 0 ? Math.min(1, Math.max(0, left / maxScroll)) : 1
    const estIndex =
      maxScroll > 0
        ? Math.min(totalCount, Math.max(1, Math.round(progress * (totalCount - 1)) + 1))
        : 1

    setScrollState((prev) => {
      const canPrev = left > 8
      const canNext = maxScroll > 8 && left < maxScroll - 8
      if (
        prev.canPrev === canPrev &&
        prev.canNext === canNext &&
        Math.abs(prev.progress - progress) < 0.004 &&
        prev.visibleIndex === estIndex
      ) {
        return prev
      }
      return { canPrev, canNext, progress, visibleIndex: estIndex }
    })

    if (isMobileAutoMode && isSectionVisible) {
      scheduleMobileCenterFlip()
    }
  }, [isMobileAutoMode, isSectionVisible, scheduleMobileCenterFlip, totalCount])

  useEffect(() => {
    const el = trackRef.current
    if (!el) return
    updateScrollState()

    let raf = 0
    const onScroll = () => {
      if (!raf) {
        raf = window.requestAnimationFrame(() => {
          raf = 0
          updateScrollState()
        })
      }
    }

    el.addEventListener('scroll', onScroll, { passive: true })
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(updateScrollState)
        : null
    ro?.observe(el)

    return () => {
      el.removeEventListener('scroll', onScroll)
      if (raf) window.cancelAnimationFrame(raf)
      ro?.disconnect()
      cancelInertia()
    }
  }, [cancelInertia, totalCount, updateScrollState])

  const scrollByStep = (direction: -1 | 1) => {
    const el = trackRef.current
    if (!el) return
    cancelInertia()
    const step = Math.max(296, Math.round(el.clientWidth * 0.68))
    el.scrollBy({ left: direction * step, behavior: 'smooth' })
  }

  const startInertia = (initialVelocity: number) => {
    const el = trackRef.current
    if (!el) return
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return
    }
    cancelInertia()
    let v = initialVelocity
    let lastTs = performance.now()

    const tick = (ts: number) => {
      const dt = Math.min(ts - lastTs, 32)
      lastTs = ts
      if (!el || Math.abs(v) < 0.04) {
        inertiaRafRef.current = 0
        return
      }
      const next = el.scrollLeft - v * dt
      el.scrollLeft = next
      const decay = Math.pow(0.92, dt / 16)
      v *= decay
      if (next <= 0 || next >= el.scrollWidth - el.clientWidth) {
        inertiaRafRef.current = 0
        return
      }
      inertiaRafRef.current = window.requestAnimationFrame(tick)
    }

    inertiaRafRef.current = window.requestAnimationFrame(tick)
  }

  const handleTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return
    const el = trackRef.current
    if (!el) return
    cancelInertia()

    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startScrollLeft: el.scrollLeft,
      lastX: e.clientX,
      lastTime: performance.now(),
      velocity: 0,
      moved: false,
      pointerType: e.pointerType,
    }
  }

  const handleTrackPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current
    if (!ds.active || e.pointerType !== 'mouse') return
    const el = trackRef.current
    if (!el) return

    const dx = e.clientX - ds.startX
    if (!ds.moved && Math.abs(dx) > 6) {
      ds.moved = true
      setIsDragging(true)
      setHoveredId(null)
      try {
        el.setPointerCapture(e.pointerId)
      } catch {}
    }

    if (ds.moved) {
      e.preventDefault()
      const now = performance.now()
      const dt = Math.max(1, now - ds.lastTime)
      const instantV = (e.clientX - ds.lastX) / dt
      ds.velocity = ds.velocity * 0.6 + instantV * 0.4
      ds.lastX = e.clientX
      ds.lastTime = now
      el.scrollLeft = ds.startScrollLeft - dx
    }
  }

  const endTrackDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragStateRef.current
    if (!ds.active || e.pointerType !== 'mouse') return
    const el = trackRef.current
    const wasMoved = ds.moved
    const velocity = ds.velocity

    ds.active = false
    ds.pointerId = null
    ds.moved = false
    setIsDragging(false)

    if (el && el.hasPointerCapture?.(e.pointerId)) {
      try {
        el.releasePointerCapture(e.pointerId)
      } catch {}
    }

    if (wasMoved) {
      suppressClickUntilRef.current = performance.now() + 180
      if (Math.abs(velocity) > 0.14) {
        startInertia(velocity)
      }
    }
  }

  const handleCardPointerEnter = (
    e: React.PointerEvent<HTMLDivElement>,
    id: string,
  ) => {
    if (e.pointerType !== 'mouse' || dragStateRef.current.moved || isDragging) {
      return
    }
    setHoveredId(id)
  }

  const handleCardPointerLeave = (
    e: React.PointerEvent<HTMLDivElement>,
    id: string,
  ) => {
    if (e.pointerType !== 'mouse') return
    setHoveredId((prev) => (prev === id ? null : prev))
  }

  const touchTapRef = useRef<{
    id: string | null
    x: number
    y: number
    active: boolean
  }>({ id: null, x: 0, y: 0, active: false })

  const handleCardPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    id: string,
  ) => {
    if (e.pointerType === 'touch' || e.pointerType === 'pen') {
      touchTapRef.current = {
        id,
        x: e.clientX,
        y: e.clientY,
        active: true,
      }
    }
  }

  const handleCardPointerUp = (
    e: React.PointerEvent<HTMLDivElement>,
    id: string,
  ) => {
    if (e.pointerType !== 'touch' && e.pointerType !== 'pen') return
    const tt = touchTapRef.current
    touchTapRef.current = { id: null, x: 0, y: 0, active: false }
    if (!tt.active || tt.id !== id) return

    // Let links on the already-flipped back face navigate cleanly
    const target = e.target as HTMLElement | null
    if (target?.closest('a')) return

    const dx = Math.abs(e.clientX - tt.x)
    const dy = Math.abs(e.clientY - tt.y)
    if (dx < 10 && dy < 10) {
      suppressClickUntilRef.current = performance.now() + 260
      if (autoFlipTimerRef.current) {
        clearTimeout(autoFlipTimerRef.current)
        autoFlipTimerRef.current = null
      }
      const currentlyOpen = tappedId === id || autoFlippedId === id
      if (currentlyOpen) {
        manualClosedIdRef.current = id
        setAutoFlippedId((prev) => (prev === id ? null : prev))
        setTappedId((prev) => (prev === id ? null : prev))
      } else {
        manualClosedIdRef.current = null
        setAutoFlippedId(null)
        setTappedId(id)
      }
    }
  }

  const handleCardClick = (e: React.MouseEvent<HTMLDivElement>, id: string) => {
    if (performance.now() < suppressClickUntilRef.current) {
      e.preventDefault()
      return
    }
    const target = e.target as HTMLElement | null
    if (target?.closest('a')) return

    // Keyboard or non-mouse fallback click toggles card cleanly without fighting mouse hover
    if (e.detail === 0) {
      setTappedId((prev) => (prev === id ? null : id))
    }
  }

  return (
    <section
      ref={sectionRef}
      id="client-portfolio-showcase"
      aria-label="Client Portfolio Showcase"
      className="relative overflow-hidden border-y border-black/[0.06] bg-[#f4f5f7] py-12 sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        {/* Top Reference Header */}
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end md:gap-5">
          <div>
            <p className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#6b7280] sm:text-[11px] sm:tracking-[0.16em]">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#00d26a]" />
              <span>Studio &mdash; Client Portfolio Archive</span>
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-[#0a0b0d] sm:text-5xl">
              Explore the craft{' '}
              <span className="text-[#6b7280]">behind every client.</span>
            </h2>
          </div>

          <div className="flex flex-col items-start gap-2 md:items-end">
            <span className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-3.5 py-1.5 font-mono text-[11px] font-medium text-[#0a0b0d]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
              <span>
                {totalCount} {totalCount === 1 ? 'Client' : 'Clients'} &bull;
                Continuous Gallery
              </span>
            </span>
            <p className="max-w-xs text-xs leading-relaxed text-[#6b7280] md:text-right">
              Hover on desktop or tap on mobile to flip details. Drag, swipe, or
              use arrows below to browse all works.
            </p>
          </div>
        </div>
      </div>

      {/* Continuous Horizontal Draggable Hanging Gallery (all clients in one smooth rail) */}
      <div className="relative mt-11 sm:mt-14">
        {/* Edge Fade Scroll Affordances */}
        <div
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-y-0 left-0 z-30 w-8 bg-gradient-to-r from-[#f4f5f7] to-transparent transition-opacity duration-300 sm:w-16',
            scrollState.canPrev ? 'opacity-100' : 'opacity-0',
          )}
        />
        <div
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute inset-y-0 right-0 z-30 w-10 bg-gradient-to-l from-[#f4f5f7] to-transparent transition-opacity duration-300 sm:w-20',
            scrollState.canNext ? 'opacity-100' : 'opacity-0',
          )}
        />

        <div
          ref={trackRef}
          data-hanging-track="true"
          onPointerDown={handleTrackPointerDown}
          onPointerMove={handleTrackPointerMove}
          onPointerUp={endTrackDrag}
          onPointerCancel={endTrackDrag}
          onWheel={cancelInertia}
          style={{ touchAction: 'pan-x pan-y' }}
          className={cn(
            'relative overflow-x-auto overflow-y-visible overscroll-x-contain pb-8 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
            isDragging
              ? 'cursor-grabbing select-none'
              : 'cursor-grab snap-x snap-proximity',
          )}
        >
          {/* Inner Rail spanning all 14+ cards + continuous taut studio wire */}
          <div className="relative flex w-max min-w-full items-start gap-5 px-[calc((100vw-min(78vw,300px))/2)] sm:gap-6 sm:px-8 lg:px-[max(2rem,calc((100vw-1320px)/2+2rem))]">
            {/* Continuous Taut Horizontal Wire behind all pins */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-3 h-px bg-black/15"
            />

            {items.map((item, idx) => {
              const isFlipped =
                hoveredId === item.id ||
                tappedId === item.id ||
                autoFlippedId === item.id
              const mediaBadge = buildMediaBadgeText(item)

              return (
                <div
                  key={item.id}
                  className={cn(
                    'relative w-[78vw] max-w-[300px] shrink-0 snap-center pt-7 sm:w-[292px] sm:max-w-none sm:snap-start',
                    'transition-transform duration-500 ease-out',
                    CARD_TILTS[idx % CARD_TILTS.length],
                    isFlipped && 'z-20 -translate-y-2',
                  )}
                >
                  {/* Realistic Hanging Clip / Pin */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 top-0 z-20 flex -translate-x-1/2 flex-col items-center"
                  >
                    <span className="h-3.5 w-3.5 rounded-full border-2 border-neutral-400 bg-white shadow-sm" />
                    <span className="h-4 w-5 rounded-b-md border border-black/15 bg-gradient-to-b from-neutral-200 to-neutral-300 shadow-sm" />
                  </div>

                  {/* Stationary Outer Hover/Tap Hit Zone (prevents 3D flip flicker!) */}
                  <div
                    role="button"
                    tabIndex={0}
                    aria-pressed={isFlipped}
                    aria-label={`${item.title} — ${isFlipped ? 'Showing details' : 'Flip for details'}`}
                    data-flip-card={item.caseCode}
                    data-item-id={item.id}
                    data-client-slug={item.detailHref}
                    data-flipped={isFlipped ? 'true' : 'false'}
                    onPointerEnter={(e) => handleCardPointerEnter(e, item.id)}
                    onPointerLeave={(e) => handleCardPointerLeave(e, item.id)}
                    onPointerDown={(e) => handleCardPointerDown(e, item.id)}
                    onPointerUp={(e) => handleCardPointerUp(e, item.id)}
                    onClick={(e) => handleCardClick(e, item.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setTappedId((prev) => (prev === item.id ? null : item.id))
                      }
                    }}
                    style={{ contain: 'layout style' }}
                    className="perspective-1200 group block cursor-pointer select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00d26a] focus-visible:ring-offset-4 focus-visible:rounded-[22px]"
                  >
                    <div
                      className={cn(
                        'preserve-3d relative h-[384px] w-full transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]',
                        isFlipped ? 'rotate-y-180' : 'rotate-y-0',
                      )}
                    >
                      {/* FRONT FACE */}
                      <div
                        className={cn(
                          'backface-hidden rotate-y-0 absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[22px] border border-black/[0.08] bg-white p-4 shadow-[0_18px_36px_-18px_rgba(10,11,13,0.2)]',
                          isFlipped
                            ? 'pointer-events-none'
                            : 'pointer-events-auto',
                        )}
                      >
                        {/* Subtle Hover Shimmer Sweep */}
                        <div
                          aria-hidden="true"
                          className="card-shimmer-sweep pointer-events-none absolute inset-y-0 left-0 z-20 w-1/2 bg-gradient-to-r from-transparent via-[#00d26a]/20 to-transparent opacity-0 group-hover:opacity-100"
                        />

                        <div>
                          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b7280]">
                            <span>BETROVERSE &bull; CASE</span>
                            <span className="font-semibold text-[#0a0b0d]">
                              {item.caseCode}
                            </span>
                          </div>

                          <div
                            className={cn(
                              'relative mt-3 h-[206px] overflow-hidden rounded-xl border border-black/[0.05]',
                              item.isLogoFallback
                                ? 'bg-[#0a0b0d]'
                                : 'bg-[#f3f4f6]',
                            )}
                          >
                            {item.coverUrl ? (
                              <ResponsiveImage
                                src={item.coverUrl}
                                alt={`${item.clientName} — creative portfolio showcase`}
                                targetWidth={600}
                                quality={82}
                                priority={idx < 4}
                                draggable={false}
                                sizes="(max-width: 640px) 78vw, 292px"
                                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                              />
                            ) : (
                              <div className="flex h-full flex-col items-center justify-center bg-[#0a0b0d] p-4 text-center">
                                <span className="mb-2 h-1.5 w-6 rounded-full bg-[#00d26a]" />
                                <span className="text-sm font-semibold text-white">
                                  {item.title}
                                </span>
                              </div>
                            )}

                            {/* Optional Media Count Pill (Reels / Visuals) */}
                            {mediaBadge && (
                              <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-[#0a0b0d]/85 px-2.5 py-1 font-mono text-[9px] font-medium uppercase tracking-wider text-[#b8ff3b]">
                                {item.videoCount > 0 ? (
                                  <Film className="h-2.5 w-2.5 text-[#00d26a]" />
                                ) : (
                                  <ImageIcon className="h-2.5 w-2.5 text-[#00d26a]" />
                                )}
                                <span>{mediaBadge}</span>
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="pt-3">
                          <h3 className="truncate text-base font-semibold tracking-tight text-[#0a0b0d]">
                            {item.title}
                          </h3>
                          <p className="truncate text-xs text-[#6b7280]">
                            {item.categoryLabel}
                          </p>
                          <div className="mt-3 flex items-center justify-between border-t border-black/[0.06] pt-2.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[#6b7280]">
                            <span className="hidden md:inline">
                              Hover Details
                            </span>
                            <span className="md:hidden">Tap Details</span>
                            <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#00d26a]/30 bg-[#00d26a]/10 text-[#00a854] transition-[transform,background-color,color] duration-300 group-hover:rotate-90 group-hover:bg-[#00d26a] group-hover:text-[#0a0b0d]">
                              <RotateCw className="h-3 w-3" />
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* BACK FACE */}
                      <div
                        className={cn(
                          'backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[22px] border border-[#00d26a]/40 bg-gradient-to-br from-white via-[#f2fdf7] to-[#f4f5f7] p-5 shadow-[0_22px_44px_-18px_rgba(10,11,13,0.24)]',
                          isFlipped
                            ? 'pointer-events-auto'
                            : 'pointer-events-none',
                        )}
                      >
                        <div>
                          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b7280]">
                            <span>BETROVERSE &bull; CASE</span>
                            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0a0b0d]">
                              <span>{item.caseCode}</span>
                              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#00d26a]/15 text-[#00a854]">
                                <RotateCw className="h-2.5 w-2.5" />
                              </span>
                            </span>
                          </div>

                          <h3 className="mt-3.5 line-clamp-1 text-base font-semibold tracking-tight text-[#0a0b0d]">
                            {item.clientName}
                          </h3>
                          <p className="mt-0.5 text-[11px] font-medium text-[#00a854]">
                            {item.categoryLabel}
                          </p>

                          <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-[#4b5563]">
                            {item.description}
                          </p>

                          <div className="mt-3.5">
                            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#6b7280]">
                              Creative Scope
                            </p>
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {item.services.map((srv) => (
                                <span
                                  key={srv}
                                  className="rounded-full border border-[#00d26a]/30 bg-white px-2.5 py-0.5 text-[10px] font-medium text-[#0a0b0d]"
                                >
                                  {srv}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-black/[0.08] pt-3.5">
                          <div className="min-w-0">
                            <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#6b7280]">
                              Archive Works
                            </p>
                            <p className="truncate text-[11px] font-semibold text-[#0a0b0d]">
                              {mediaBadge ?? 'View Client Works'}
                            </p>
                          </div>

                          <Link
                            href={item.detailHref}
                            prefetch={false}
                            draggable={false}
                            onClick={(e) => {
                              e.stopPropagation()
                              if (performance.now() < suppressClickUntilRef.current) {
                                e.preventDefault()
                              }
                            }}
                            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#0a0b0d] px-3.5 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-[#00d26a] hover:text-[#0a0b0d]"
                          >
                            <span>View Case</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Bottom Minimal Controls: Progress Affordance + Double-Sided Arrows */}
      <div className="mx-auto mt-4 flex max-w-[1320px] flex-col gap-4 px-5 sm:mt-6 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] uppercase tracking-[0.16em] text-[#6b7280]">
          <span>
            {String(scrollState.visibleIndex).padStart(2, '0')} / {totalFormatted}
          </span>
          <div
            aria-hidden="true"
            className="h-1 w-28 overflow-hidden rounded-full bg-black/10 sm:w-40"
          >
            <div
              className="h-full rounded-full bg-[#00d26a] transition-[width] duration-200"
              style={{
                width: `${Math.max(12, Math.round(scrollState.progress * 100))}%`,
              }}
            />
          </div>
          <span className="hidden md:inline">
            Hover to flip &bull; Drag to browse
          </span>
          <span className="md:hidden">Auto-flip &bull; Swipe or tap</span>
        </div>

        <div className="flex items-center justify-between gap-3 sm:justify-end">
          <Link
            href="/clients"
            prefetch={false}
            className="inline-flex min-h-[40px] items-center font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#52525b] underline decoration-black/20 underline-offset-4 transition-colors hover:text-[#0a0b0d] hover:decoration-[#00d26a] sm:min-h-0"
          >
            All {totalCount} Clients
          </Link>

          <div
            role="group"
            aria-label="Gallery navigation controls"
            className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white p-1 shadow-xs"
          >
            <button
              type="button"
              onClick={() => scrollByStep(-1)}
              disabled={!scrollState.canPrev}
              aria-label="Previous client projects"
              data-showcase-prev="true"
              className={cn(
                'inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors sm:h-8 sm:w-8',
                scrollState.canPrev
                  ? 'text-[#0a0b0d] hover:bg-[#0a0b0d] hover:text-[#b8ff3b]'
                  : 'cursor-not-allowed text-black/25',
              )}
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span aria-hidden="true" className="h-4 w-px bg-black/10" />
            <button
              type="button"
              onClick={() => scrollByStep(1)}
              disabled={!scrollState.canNext}
              aria-label="Next client projects"
              data-showcase-next="true"
              className={cn(
                'inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors sm:h-8 sm:w-8',
                scrollState.canNext
                  ? 'text-[#0a0b0d] hover:bg-[#0a0b0d] hover:text-[#b8ff3b]'
                  : 'cursor-not-allowed text-black/25',
              )}
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Unified Global Client Work Showcase (All Clients Collectively) */}
      <GlobalWorkGallery items={globalMedia} />
    </section>
  )
}

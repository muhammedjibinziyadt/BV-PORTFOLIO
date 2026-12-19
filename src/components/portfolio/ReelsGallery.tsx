'use client'

import Link from 'next/link'
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { FeaturedVideoCard } from '@/components/clients/FeaturedVideoCard'
import type { ProjectMediaWithProject } from '@/lib/services/media.service'
import { cn } from '@/utils/cn'

interface ReelsGalleryProps {
  videos: ProjectMediaWithProject[]
  eyebrow?: string
  heading?: string
  description?: string
  showClientLinks?: boolean
  id?: string
  className?: string
  rightSlot?: React.ReactNode
}

export function ReelsGallery({
  videos,
  eyebrow = 'Motion & Social Reels',
  heading = 'Instagram Reels & Motion Showcase.',
  description = 'Vertical client productions streamed through official Instagram embeds with interactive spotlight focus.',
  showClientLinks = true,
  id,
  className,
  rightSlot,
}: ReelsGalleryProps) {
  const sectionRef = useRef<HTMLElement | null>(null)
  const trackRef = useRef<HTMLDivElement | null>(null)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [motionPaused, setMotionPaused] = useState(false)
  const [canAutoGlide, setCanAutoGlide] = useState(false)
  const [isVisible, setIsVisible] = useState(false)

  const activeFocusId = hoveredId ?? selectedId

  // Pause background auto-glide completely while off-screen
  useEffect(() => {
    const sec = sectionRef.current
    if (!sec || typeof IntersectionObserver === 'undefined') {
      setIsVisible(true)
      return
    }
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (entry) setIsVisible(entry.isIntersecting)
      },
      { threshold: 0.05 },
    )
    io.observe(sec)
    return () => io.disconnect()
  }, [])

  // Detect whether horizontal overflow exists (mobile, tablet, or 6+ reels on desktop)
  useEffect(() => {
    const el = trackRef.current
    if (!el || typeof ResizeObserver === 'undefined') return

    const checkOverflow = () => {
      setCanAutoGlide(el.scrollWidth - el.clientWidth > 12)
    }
    checkOverflow()
    const ro = new ResizeObserver(checkOverflow)
    ro.observe(el)
    return () => ro.disconnect()
  }, [videos.length])

  // Gentle smooth continuous carousel motion (only while visible; pauses on hover, selection, touch, or reduced-motion)
  useEffect(() => {
    const el = trackRef.current
    if (
      !el ||
      !isVisible ||
      !canAutoGlide ||
      motionPaused ||
      activeFocusId !== null
    ) {
      return
    }
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return
    }

    let rafId = 0
    let lastTs = 0
    let direction = 1
    let isPointerDown = false

    const onPointerDown = () => {
      isPointerDown = true
    }
    const onPointerUp = () => {
      isPointerDown = false
    }

    el.addEventListener('pointerdown', onPointerDown, { passive: true })
    window.addEventListener('pointerup', onPointerUp, { passive: true })

    const tick = (ts: number) => {
      if (!lastTs) lastTs = ts
      const dt = Math.min(ts - lastTs, 64)
      lastTs = ts

      if (!isPointerDown && !document.hidden && el) {
        const maxScroll = el.scrollWidth - el.clientWidth
        if (maxScroll > 12) {
          const step = (dt / 1000) * 28 * direction
          const next = el.scrollLeft + step
          if (next >= maxScroll - 1) {
            direction = -1
          } else if (next <= 1) {
            direction = 1
          }
          el.scrollLeft = Math.max(0, Math.min(maxScroll, next))
        }
      }
      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => {
      window.cancelAnimationFrame(rafId)
      el.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('pointerup', onPointerUp)
    }
  }, [isVisible, canAutoGlide, motionPaused, activeFocusId])

  if (videos.length === 0) return null

  const scrollTrack = (direction: -1 | 1) => {
    const el = trackRef.current
    if (!el) return
    setMotionPaused(true)
    const step = Math.max(260, Math.round(el.clientWidth * 0.65))
    el.scrollBy({ left: direction * step, behavior: 'smooth' })
  }

  return (
    <section
      ref={sectionRef}
      id={id}
      aria-label="Instagram Reel Showcase Gallery"
      className={cn(
        'relative overflow-hidden rounded-[24px] border border-white/10 bg-[#050608] px-4 py-7 text-white shadow-[0_32px_90px_-28px_rgba(0,0,0,0.9)] sm:rounded-[32px] sm:px-8 sm:py-11',
        className,
      )}
    >
      {/* Subtle Studio Spotlight Glow (composited radial gradient instead of heavy blur filter) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 h-80 w-[760px] -translate-x-1/2 bg-[radial-gradient(ellipse_at_center,rgba(0,210,106,0.13)_0%,transparent_70%)]"
      />

      <div className="relative z-10 flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#b8ff3b]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
            {eyebrow}
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-4xl">
            {heading}
          </h2>
          {description && (
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-neutral-400">
              {description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-end">
          {rightSlot}
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-[11px] text-neutral-300">
            {videos.length} {videos.length === 1 ? 'reel' : 'reels'}
          </span>
          {canAutoGlide && (
            <>
              <button
                type="button"
                onClick={() => setMotionPaused((prev) => !prev)}
                aria-label={
                  motionPaused
                    ? 'Resume gallery glide'
                    : 'Pause gallery glide'
                }
                className="inline-flex h-10 items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 text-[11px] text-neutral-300 transition-colors hover:border-[#00d26a] hover:text-[#b8ff3b] sm:h-8 sm:px-2.5"
              >
                {motionPaused ? (
                  <>
                    <Play className="h-3 w-3" />
                    <span>Auto</span>
                  </>
                ) : (
                  <>
                    <Pause className="h-3 w-3" />
                    <span>Glide</span>
                  </>
                )}
              </button>
              <div className="hidden items-center gap-1.5 sm:flex">
                <button
                  type="button"
                  onClick={() => scrollTrack(-1)}
                  aria-label="Previous reels"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition-colors hover:border-[#00d26a] hover:text-[#b8ff3b]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollTrack(1)}
                  aria-label="Next reels"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition-colors hover:border-[#00d26a] hover:text-[#b8ff3b]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* 5-Up Desktop / <=3 Tablet / Swipe Mobile Vertical 9:16 Stage */}
      <div
        ref={trackRef}
        className={cn(
          'relative z-10 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-4 pt-3 scroll-smooth [scrollbar-color:rgba(255,255,255,0.22)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1.5',
          videos.length < 5 && !canAutoGlide && 'lg:justify-center',
        )}
      >
        {videos.map((video) => {
          const isFocused = activeFocusId === video.id
          const isDimmed = activeFocusId !== null && !isFocused

          return (
            <div
              key={video.id}
              onMouseEnter={() => setHoveredId(video.id)}
              onMouseLeave={() =>
                setHoveredId((prev) => (prev === video.id ? null : prev))
              }
              onFocus={() => setSelectedId(video.id)}
              onBlur={() =>
                setSelectedId((prev) => (prev === video.id ? null : prev))
              }
              onClick={() =>
                setSelectedId((prev) => (prev === video.id ? null : video.id))
              }
              className={cn(
                'w-[70vw] shrink-0 snap-start transition-[transform,opacity] duration-300 ease-out sm:w-[46vw] md:w-[calc((100%-32px)/3)] lg:w-[calc((100%-64px)/5)]',
                isFocused && 'z-20 -translate-y-2 scale-[1.04]',
                isDimmed && 'scale-[0.97] opacity-75',
              )}
            >
              <FeaturedVideoCard
                video={video}
                showClientLink={showClientLinks}
                dark
              />
              {video.project && !video.client && (
                <div className="mt-2 px-1">
                  <Link
                    href={`/portfolio/${video.project.slug}`}
                    className="text-[11px] text-neutral-400 transition-colors hover:text-[#b8ff3b]"
                  >
                    {video.project.title}
                  </Link>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

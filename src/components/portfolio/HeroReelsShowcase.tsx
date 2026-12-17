'use client'

import Link from 'next/link'
import { ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  InstagramGlyph,
  VideoEmbedPlayer,
} from '@/components/portfolio/VideoEmbedPlayer'
import type { ProjectMediaWithProject } from '@/lib/services/media.service'
import type { ProjectWithRelations } from '@/types/database'
import { cn } from '@/utils/cn'

interface HeroReelsShowcaseProps {
  reels: ProjectMediaWithProject[]
  projects: ProjectWithRelations[]
}

export function HeroReelsShowcase({ reels, projects }: HeroReelsShowcaseProps) {
  const trackRef = useRef<HTMLDivElement | null>(null)
  const [hoveredId, setHoveredId] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [motionPaused, setMotionPaused] = useState(false)
  const [canAutoGlide, setCanAutoGlide] = useState(false)

  const activeFocusId = hoveredId ?? selectedId

  const categoryBadgeLabel =
    reels[0]?.category?.name ??
    projects[0]?.project_type ??
    projects[0]?.category?.name ??
    'creative-direction'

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
  }, [reels.length])

  useEffect(() => {
    const el = trackRef.current
    if (!el || !canAutoGlide || motionPaused || activeFocusId !== null) return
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

      if (!isPointerDown && el) {
        const maxScroll = el.scrollWidth - el.clientWidth
        if (maxScroll > 12) {
          const step = (dt / 1000) * 26 * direction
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
  }, [canAutoGlide, motionPaused, activeFocusId])

  const scrollTrack = (direction: -1 | 1) => {
    const el = trackRef.current
    if (!el) return
    setMotionPaused(true)
    const step = Math.max(240, Math.round(el.clientWidth * 0.65))
    el.scrollBy({ left: direction * step, behavior: 'smooth' })
  }

  return (
    <div
      data-hero-reels-showcase
      className="relative mx-auto mt-10 flex w-full max-w-[1220px] flex-col items-center"
    >
      {/* Floating Context Pills Preserved */}
      <div className="pointer-events-none relative mx-auto hidden w-full max-w-[780px] justify-between px-4 sm:flex">
        <span className="animate-float-slow inline-flex items-center gap-1.5 rounded-full bg-[#0a0b0d] px-3.5 py-1.5 text-xs font-medium text-white shadow-lg">
          <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
          @betroverse
        </span>
        <span className="animate-float-delayed inline-flex items-center gap-1.5 rounded-full bg-[#b8ff3b] px-3.5 py-1.5 text-xs font-semibold text-[#0a0b0d] shadow-md">
          @{categoryBadgeLabel}
        </span>
      </div>

      {/* Carousel Controls Bar (only when overflowing multiple Reels) */}
      {canAutoGlide && (
        <div className="mt-4 flex items-center gap-2 self-end px-2">
          <button
            type="button"
            onClick={() => setMotionPaused((prev) => !prev)}
            aria-label={
              motionPaused ? 'Resume hero reels glide' : 'Pause hero reels glide'
            }
            className="inline-flex h-8 items-center gap-1 rounded-full border border-black/10 bg-white px-3 text-[11px] font-medium text-[#0a0b0d] shadow-xs transition-colors hover:border-[#00d26a]"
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
          <button
            type="button"
            onClick={() => scrollTrack(-1)}
            aria-label="Previous featured reels"
            className="hidden h-8 w-8 items-center justify-center rounded-full border border-black/10 bg-white text-[#0a0b0d] shadow-xs transition-colors hover:border-[#00d26a] hover:bg-[#0a0b0d] hover:text-white sm:inline-flex"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => scrollTrack(1)}
            aria-label="Next featured reels"
            className="hidden h-8 w-8 items-center justify-center rounded-full border border-black/10 bg-white text-[#0a0b0d] shadow-xs transition-colors hover:border-[#00d26a] hover:bg-[#0a0b0d] hover:text-white sm:inline-flex"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Horizontal 3-5 Card Responsive Hero Reels Showcase */}
      {reels.length > 0 ? (
        <div
          ref={trackRef}
          className={cn(
            'mt-5 flex w-full snap-x snap-mandatory gap-4 overflow-x-auto px-2 pb-5 pt-3 text-left scroll-smooth [scrollbar-color:rgba(10,11,13,0.18)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1.5',
            reels.length <= 4 && !canAutoGlide && 'sm:justify-center',
          )}
        >
          {reels.map((reel) => {
            const isFocused = activeFocusId === reel.id
            const isDimmed = activeFocusId !== null && !isFocused

            return (
              <article
                key={reel.id}
                onMouseEnter={() => setHoveredId(reel.id)}
                onMouseLeave={() =>
                  setHoveredId((prev) => (prev === reel.id ? null : prev))
                }
                onFocus={() => setSelectedId(reel.id)}
                onBlur={() =>
                  setSelectedId((prev) => (prev === reel.id ? null : prev))
                }
                onClick={() =>
                  setSelectedId((prev) => (prev === reel.id ? null : reel.id))
                }
                className={cn(
                  'w-[68vw] max-w-[260px] shrink-0 snap-start overflow-hidden rounded-[22px] border border-black/10 bg-[#0b0d11] text-white shadow-[0_22px_52px_-20px_rgba(10,11,13,0.35)] transition-all duration-300 ease-out sm:w-[215px] md:w-[calc((100%-32px)/3)] lg:w-[calc((100%-48px)/4)] xl:w-[calc((100%-64px)/5)]',
                  isFocused &&
                    'z-20 -translate-y-2 scale-[1.04] border-[#00d26a] ring-2 ring-[#00d26a]/45 shadow-[0_30px_65px_-16px_rgba(0,210,106,0.32)]',
                  isDimmed && 'scale-[0.97] opacity-80',
                )}
              >
                <VideoEmbedPlayer
                  media={reel}
                  dark
                  className="rounded-none border-0 shadow-none"
                />
                {reel.client && (
                  <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-[#0d1016] px-3.5 py-2 text-[11px]">
                    <Link
                      href={`/clients/${reel.client.slug}`}
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 font-semibold text-[#b8ff3b] transition-colors hover:text-[#00d26a]"
                    >
                      <span className="truncate">{reel.client.name}</span>
                      <ArrowUpRight className="h-3 w-3 shrink-0" />
                    </Link>
                    {reel.category && (
                      <span className="truncate text-[10px] text-neutral-400">
                        {reel.category.name}
                      </span>
                    )}
                  </div>
                )}
              </article>
            )
          })}
        </div>
      ) : (
        <div className="mx-auto mt-6 flex max-w-md flex-col items-center rounded-[24px] border border-dashed border-black/15 bg-white px-6 py-8 text-center shadow-xs">
          <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-[#0a0b0d] text-[#00d26a]">
            <InstagramGlyph className="h-5 w-5" />
          </span>
          <p className="mt-3 text-sm font-semibold text-[#0a0b0d]">
            No featured Instagram Reels published yet.
          </p>
          <p className="mt-1 text-xs leading-relaxed text-[#6b7280]">
            Mark any published Instagram Reel as Featured in the Admin Dashboard
            to display it live in the Hero showcase.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link
              href="/clients"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0a0b0d] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#00d26a] hover:text-[#0a0b0d]"
            >
              <span>Client Showcases</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/admin/videos"
              className="inline-flex items-center gap-1.5 rounded-full border border-black/12 bg-[#fafafb] px-4 py-2 text-xs font-medium text-[#0a0b0d] hover:border-black/30"
            >
              <span>Manage Featured Reels</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}

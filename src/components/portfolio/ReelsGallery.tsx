'use client'

import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useRef } from 'react'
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
  description = 'Vertical social productions and brand stories streamed directly through official embeds.',
  showClientLinks = true,
  id,
  className,
  rightSlot,
}: ReelsGalleryProps) {
  const trackRef = useRef<HTMLDivElement | null>(null)

  if (videos.length === 0) return null

  const scrollTrack = (direction: -1 | 1) => {
    const el = trackRef.current
    if (!el) return
    el.scrollBy({ left: direction * 340, behavior: 'smooth' })
  }

  return (
    <section
      id={id}
      className={cn(
        'overflow-hidden rounded-[32px] border border-white/10 bg-[#06070a] p-6 text-white shadow-[0_32px_90px_-30px_rgba(0,0,0,0.85)] sm:p-10',
        className,
      )}
    >
      <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#b8ff3b]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
            {eyebrow}
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-4xl">
            {heading}
          </h2>
          {description && (
            <p className="mt-2 max-w-xl text-xs leading-relaxed text-neutral-400">
              {description}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-end">
          {rightSlot}
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-[11px] text-neutral-300">
            {videos.length} {videos.length === 1 ? 'reel' : 'reels'}
          </span>
          {videos.length > 1 && (
            <div className="hidden items-center gap-1.5 sm:flex">
              <button
                type="button"
                onClick={() => scrollTrack(-1)}
                aria-label="Scroll reels left"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition-colors hover:border-[#00d26a] hover:text-[#b8ff3b]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollTrack(1)}
                aria-label="Scroll reels right"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition-colors hover:border-[#00d26a] hover:text-[#b8ff3b]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Smooth Horizontal Snap-Scrolling Vertical 9:16 Gallery */}
      <div
        ref={trackRef}
        className="mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto pb-3 scroll-smooth [scrollbar-color:rgba(255,255,255,0.2)_transparent] [scrollbar-width:thin]"
      >
        {videos.map((video) => (
          <div
            key={video.id}
            className="w-[272px] shrink-0 snap-start sm:w-[304px] lg:w-[320px]"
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
        ))}
      </div>
    </section>
  )
}

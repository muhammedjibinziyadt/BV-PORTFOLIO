'use client'

import Link from 'next/link'
import { ArrowUpRight, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { ResponsiveImage } from './ResponsiveImage'
import type { ProjectWithRelations } from '@/types/database'
import { cn } from '@/utils/cn'

interface SpotlightMosaicProps {
  projects: ProjectWithRelations[]
}

export function SpotlightMosaic({ projects }: SpotlightMosaicProps) {
  const [selectedIndex, setSelectedIndex] = useState(0)

  if (projects.length === 0) return null

  const active = projects[selectedIndex % projects.length]
  const activeCover =
    active.thumbnail_url ??
    active.media.find((m) => m.media_type === 'image')?.media_url ??
    active.media.find((m) => m.thumbnail_url)?.thumbnail_url ??
    active.client?.logo_url ??
    null

  const surroundTiles = Array.from({ length: 8 }, (_, idx) => {
    const project = projects[idx % projects.length]
    const thumb =
      project.thumbnail_url ??
      project.media.find((m) => m.media_type === 'image')?.media_url ??
      project.media.find((m) => m.thumbnail_url)?.thumbnail_url ??
      project.client?.logo_url ??
      null
    return { project, thumb, idx: idx % projects.length }
  })

  return (
    <div className="relative mx-auto flex max-w-[1160px] flex-col-reverse gap-5 py-6 md:block md:py-8">
      {/* Surrounding Muted Field (compact 4-col thumb strip on mobile; 4x2 grid on desktop) */}
      <div className="grid grid-cols-4 gap-2 sm:gap-3 md:gap-4">
        {surroundTiles.map((tile, position) => (
          <button
            key={`${tile.project.id}-${position}`}
            type="button"
            onClick={() => setSelectedIndex(tile.idx)}
            className={cn(
              'group relative aspect-square overflow-hidden rounded-xl border border-black/[0.06] bg-[#f3f4f6] text-left transition-[transform,opacity] duration-300 md:aspect-[4/5] md:rounded-2xl',
              tile.idx === selectedIndex
                ? 'opacity-100 ring-2 ring-[#00d26a] md:opacity-90'
                : 'opacity-70 md:opacity-40 md:grayscale md:hover:opacity-75 md:hover:grayscale-0',
            )}
          >
            {tile.thumb ? (
              <ResponsiveImage
                src={tile.thumb}
                alt={tile.project.title}
                targetWidth={480}
                quality={75}
                sizes="(max-width: 640px) 50vw, 25vw"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            ) : (
              <div className="flex h-full items-end p-4 text-xs font-medium text-[#0a0b0d]">
                {tile.project.title}
              </div>
            )}
          </button>
        ))}
      </div>

      {/* Elevated Centered Spotlight Card (first on mobile, centered overlay on desktop) */}
      <div className="pointer-events-none inset-0 flex items-center justify-center md:absolute">
        <Link
          href={
            active.client?.slug
              ? `/clients/${active.client.slug}`
              : `/portfolio/${active.slug}`
          }
          prefetch={false}
          className="pointer-events-auto group relative flex w-full max-w-[340px] flex-col justify-between overflow-hidden rounded-[26px] border border-black/10 bg-[#0a0b0d] text-white shadow-[0_32px_70px_-16px_rgba(10,11,13,0.45)] transition-transform duration-500 hover:-translate-y-1.5"
        >
          <div className="relative aspect-[4/5] w-full overflow-hidden">
            {activeCover ? (
              <ResponsiveImage
                src={activeCover}
                alt={active.title}
                targetWidth={800}
                quality={85}
                sizes="340px"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            ) : (
              <div className="flex h-full items-center justify-center bg-gradient-to-br from-[#0a0b0d] to-[#064e3b] p-6 text-center text-lg font-semibold">
                {active.title}
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />

            <div className="absolute left-4 top-4 flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#b8ff3b] px-3 py-1 text-[11px] font-semibold text-[#0a0b0d]">
                <Sparkles className="h-3 w-3" />
                Spotlight
              </span>
            </div>

            <div className="absolute inset-x-0 bottom-0 p-5">
              {active.client_name && (
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#00d26a]">
                  {active.client_name}
                </p>
              )}
              <div className="mt-1 flex items-center justify-between gap-3">
                <h3 className="truncate text-lg font-semibold">{active.title}</h3>
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#0a0b0d] transition-colors group-hover:bg-[#00d26a]">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
            </div>
          </div>
        </Link>
      </div>
    </div>
  )
}

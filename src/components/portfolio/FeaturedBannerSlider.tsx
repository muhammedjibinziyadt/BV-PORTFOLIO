import { Link } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react'
import { useState } from 'react'
import { ResponsiveImage } from './ResponsiveImage'
import type { ProjectWithRelations } from '@/types/database'

interface FeaturedBannerSliderProps {
  projects: ProjectWithRelations[]
}

export function FeaturedBannerSlider({ projects }: FeaturedBannerSliderProps) {
  const [activeIndex, setActiveIndex] = useState(0)

  if (projects.length === 0) {
    return (
      <div className="relative flex min-h-[380px] flex-col justify-between overflow-hidden rounded-[28px] bg-[#0a0b0d] p-8 text-white sm:min-h-[460px] sm:p-12">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1 text-xs font-medium text-[#b8ff3b]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
            Featured Showcase Slot
          </span>
          <span className="font-mono text-xs text-white/50">00 / 00</span>
        </div>

        <div className="max-w-xl">
          <h3 className="text-2xl font-semibold tracking-tight sm:text-4xl">
            Publish featured projects in the Admin Studio to highlight flagship
            works here.
          </h3>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#00d26a] px-5 py-2.5 text-xs font-semibold text-[#0a0b0d] transition-transform hover:scale-105"
            >
              <span>Open Admin Studio</span>
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>
    )
  }

  const current = projects[activeIndex % projects.length]
  const cover =
    current.thumbnail_url ??
    current.media.find((m) => m.media_type === 'image')?.media_url ??
    current.media.find((m) => m.thumbnail_url)?.thumbnail_url ??
    null

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + projects.length) % projects.length)
  }

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % projects.length)
  }

  return (
    <div className="relative overflow-hidden rounded-[28px] border border-black/[0.06] bg-[#0a0b0d] text-white shadow-[0_24px_60px_-24px_rgba(10,11,13,0.35)]">
      <div className="relative min-h-[420px] sm:min-h-[520px]">
        {cover && (
          <ResponsiveImage
            src={cover}
            alt={`${current.title} featured cover`}
            targetWidth={1600}
            quality={85}
            sizes="(max-width: 1320px) 100vw, 1320px"
            className="absolute inset-0 h-full w-full object-cover opacity-85 transition-all duration-700"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/25" />

        <div className="relative z-10 flex min-h-[420px] flex-col justify-between p-6 sm:min-h-[520px] sm:p-10">
          {/* Top-left stacked switcher previews (Reference Video 2 0:08) */}
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2">
              {projects.slice(0, 4).map((item, idx) => {
                const thumb =
                  item.thumbnail_url ??
                  item.media.find((m) => m.media_type === 'image')?.media_url ??
                  null
                const isSelected = idx === activeIndex
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveIndex(idx)}
                    aria-label={`Select featured project ${item.title}`}
                    className={`h-14 w-11 overflow-hidden rounded-xl border transition-all ${
                      isSelected
                        ? 'scale-105 border-[#00d26a] ring-2 ring-[#00d26a]/40'
                        : 'border-white/25 opacity-70 hover:opacity-100'
                    }`}
                  >
                    {thumb ? (
                      <img
                        src={thumb}
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="flex h-full w-full items-center justify-center bg-white/10 font-mono text-[10px]">
                        0{idx + 1}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>

            {current.category && (
              <span className="rounded-full bg-[#0a0b0d]/85 px-3.5 py-1.5 text-xs font-medium text-[#b8ff3b] backdrop-blur-md">
                @{current.category.slug}
              </span>
            )}
          </div>

          {/* Bottom Info + Prev/Next Controls */}
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
            <div className="max-w-xl">
              {current.client_name && (
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#00d26a]">
                  {current.client_name}
                </p>
              )}
              <h3 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-4xl">
                {current.title}
              </h3>
              {current.description && (
                <p className="mt-2 line-clamp-2 text-sm text-white/80">
                  {current.description}
                </p>
              )}

              <div className="mt-5 flex items-center gap-3">
                <Link
                  to="/portfolio/$slug"
                  params={{ slug: current.slug }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#0a0b0d] transition-colors hover:bg-[#b8ff3b]"
                >
                  <span>View Case</span>
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {projects.length > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Previous featured project"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/40 text-white backdrop-blur-md transition-colors hover:bg-white hover:text-[#0a0b0d]"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next featured project"
                  className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/40 text-white backdrop-blur-md transition-colors hover:bg-white hover:text-[#0a0b0d]"
                >
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

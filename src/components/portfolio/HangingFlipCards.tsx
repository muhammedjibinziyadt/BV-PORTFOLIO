import { Link } from '@tanstack/react-router'
import { ArrowUpRight, RotateCw } from 'lucide-react'
import { useState } from 'react'
import { ResponsiveImage } from './ResponsiveImage'
import type { ProjectWithRelations } from '@/types/database'
import { cn } from '@/utils/cn'

interface HangingFlipCardsProps {
  projects: ProjectWithRelations[]
}

const CARD_TILTS = [
  'lg:-rotate-2 lg:translate-y-2',
  'lg:rotate-1 lg:-translate-y-1',
  'lg:-rotate-1 lg:translate-y-3',
  'lg:rotate-2 lg:translate-y-0',
]

const DISCIPLINE_FALLBACKS = [
  {
    code: '#01',
    title: 'Brand Identity',
    subtitle: 'Visual Systems & Direction',
    tags: 'Identity / Typography / Guidelines',
    summary:
      'Distinctive visual identities engineered for clarity, recall, and cross-platform consistency.',
  },
  {
    code: '#02',
    title: 'Digital Showcase',
    subtitle: 'Web & Interactive Craft',
    tags: 'Architecture / Motion / Frontend',
    summary:
      'Editorial digital experiences built with modern interactions and responsive precision.',
  },
  {
    code: '#03',
    title: 'Campaign Films',
    subtitle: 'Reels & Social Direction',
    tags: 'Storyboarding / Reels / Production',
    summary:
      'Short-form visual storytelling designed to hold attention across social channels.',
  },
  {
    code: '#04',
    title: 'Art Direction',
    subtitle: 'Photography & Lookbooks',
    tags: 'Set Direction / Styling / Grading',
    summary:
      'Cohesive visual worlds uniting product, space, and narrative into memorable frames.',
  },
]

export function HangingFlipCards({ projects }: HangingFlipCardsProps) {
  const [flippedMap, setFlippedMap] = useState<Record<string, boolean>>({})
  const displayProjects = projects.slice(0, 4)
  const hasProjects = displayProjects.length > 0

  const toggleFlip = (key: string) => {
    setFlippedMap((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  return (
    <section className="relative overflow-hidden border-y border-black/[0.06] bg-[#f4f5f7] py-20 sm:py-28">
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        {/* Top Reference Header */}
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#6b7280]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
              Our Studio — Creative Showcase
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-[#0a0b0d] sm:text-5xl">
              Explore the craft{' '}
              <span className="text-[#6b7280]">behind every frame.</span>
            </h2>
          </div>
          <p className="max-w-xs text-xs leading-relaxed text-[#6b7280]">
            Interactive case cards suspended in studio space. Click or tap any
            card to inspect project details and creative focus.
          </p>
        </div>

        {/* Taut Hanging Wire */}
        <div className="relative mt-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-3 hidden h-px bg-black/15 lg:block"
          />

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {hasProjects
              ? displayProjects.map((project, idx) => {
                  const isFlipped = Boolean(flippedMap[project.id])
                  const cover =
                    project.thumbnail_url ??
                    project.media.find((m) => m.media_type === 'image')
                      ?.media_url ??
                    project.media.find((m) => m.thumbnail_url)?.thumbnail_url ??
                    null

                  return (
                    <div
                      key={project.id}
                      className={cn(
                        'relative pt-7 transition-transform duration-500',
                        CARD_TILTS[idx % CARD_TILTS.length],
                      )}
                    >
                      {/* Hanging Clip */}
                      <div
                        aria-hidden="true"
                        className="absolute left-1/2 top-0 z-20 hidden -translate-x-1/2 flex-col items-center lg:flex"
                      >
                        <span className="h-3.5 w-3.5 rounded-full border-2 border-neutral-400 bg-white shadow-sm" />
                        <span className="h-4 w-5 rounded-b-md border border-black/15 bg-gradient-to-b from-neutral-200 to-neutral-300 shadow-sm" />
                      </div>

                      {/* 3D Flip Container */}
                      <div className="perspective-1200">
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => toggleFlip(project.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              toggleFlip(project.id)
                            }
                          }}
                          aria-pressed={isFlipped}
                          aria-label={`Flip card for ${project.title}`}
                          className={cn(
                            'group preserve-3d relative h-[365px] w-full cursor-pointer transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]',
                            isFlipped && 'rotate-y-180',
                          )}
                        >
                          {/* FRONT FACE */}
                          <div className="backface-hidden absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[22px] border border-black/[0.08] bg-white p-4 shadow-[0_18px_36px_-18px_rgba(10,11,13,0.2)]">
                            {/* Hover Iridescent Shimmer */}
                            <div
                              aria-hidden="true"
                              className="card-shimmer-sweep pointer-events-none absolute inset-y-0 left-0 z-20 w-1/2 bg-gradient-to-r from-transparent via-[#00d26a]/20 to-transparent opacity-0 group-hover:opacity-100"
                            />

                            <div>
                              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b7280]">
                                <span>BETROVERSE • CASE</span>
                                <span>#{String(idx + 1).padStart(2, '0')}</span>
                              </div>

                              <div className="mt-3 h-[196px] overflow-hidden rounded-xl bg-[#f3f4f6]">
                                {cover ? (
                                  <ResponsiveImage
                                    src={cover}
                                    alt={project.title}
                                    targetWidth={600}
                                    quality={82}
                                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                  />
                                ) : (
                                  <div className="flex h-full items-center justify-center bg-[#0a0b0d] p-4 text-center text-sm font-medium text-white">
                                    {project.title}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="pt-3">
                              <h3 className="truncate text-base font-semibold tracking-tight text-[#0a0b0d]">
                                {project.title}
                              </h3>
                              <p className="truncate text-xs text-[#6b7280]">
                                {project.category?.name ??
                                  project.project_type ??
                                  'Agency Case'}
                              </p>
                              <div className="mt-3 flex items-center justify-between border-t border-black/[0.06] pt-2.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[#6b7280]">
                                <span>Flip Details</span>
                                <RotateCw className="h-3 w-3 text-[#00a854]" />
                              </div>
                            </div>
                          </div>

                          {/* BACK FACE */}
                          <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[22px] border border-black/[0.08] bg-gradient-to-br from-white via-[#effdf5] to-[#f4f5f7] p-5 shadow-[0_18px_36px_-18px_rgba(10,11,13,0.22)]">
                            <div>
                              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b7280]">
                                <span>BETROVERSE • STUDIO</span>
                                <span>#{String(idx + 1).padStart(2, '0')}</span>
                              </div>
                              <h3 className="mt-4 text-lg font-semibold tracking-tight text-[#0a0b0d]">
                                {project.title}
                              </h3>
                              <p className="mt-1 text-xs font-medium text-[#00a854]">
                                {project.client_name ?? 'Confidential Client'}
                              </p>
                              <p className="mt-4 line-clamp-4 text-xs leading-relaxed text-[#4b5563]">
                                {project.description ||
                                  'Full project case study with creative direction, media production, and deliverables.'}
                              </p>
                            </div>

                            <div className="flex items-end justify-between border-t border-black/[0.08] pt-4">
                              <div>
                                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#6b7280]">
                                  Category
                                </p>
                                <p className="mt-0.5 text-xs font-semibold text-[#0a0b0d]">
                                  {project.category?.name ?? 'Showcase'}
                                </p>
                              </div>
                              <Link
                                to="/portfolio/$slug"
                                params={{ slug: project.slug }}
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex items-center gap-1 rounded-full bg-[#0a0b0d] px-3.5 py-2 text-[11px] font-medium text-white transition-colors hover:bg-[#00d26a] hover:text-[#0a0b0d]"
                              >
                                <span>Open</span>
                                <ArrowUpRight className="h-3.5 w-3.5" />
                              </Link>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })
              : DISCIPLINE_FALLBACKS.map((card, idx) => {
                  const isFlipped = Boolean(flippedMap[card.code])
                  return (
                    <div
                      key={card.code}
                      className={cn(
                        'relative pt-7 transition-transform duration-500',
                        CARD_TILTS[idx % CARD_TILTS.length],
                      )}
                    >
                      <div
                        aria-hidden="true"
                        className="absolute left-1/2 top-0 z-20 hidden -translate-x-1/2 flex-col items-center lg:flex"
                      >
                        <span className="h-3.5 w-3.5 rounded-full border-2 border-neutral-400 bg-white shadow-sm" />
                        <span className="h-4 w-5 rounded-b-md border border-black/15 bg-gradient-to-b from-neutral-200 to-neutral-300 shadow-sm" />
                      </div>

                      <div className="perspective-1200">
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => toggleFlip(card.code)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              toggleFlip(card.code)
                            }
                          }}
                          aria-pressed={isFlipped}
                          className={cn(
                            'group preserve-3d relative h-[355px] w-full cursor-pointer transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]',
                            isFlipped && 'rotate-y-180',
                          )}
                        >
                          <div className="backface-hidden absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[22px] border border-black/[0.08] bg-white p-4 shadow-[0_18px_36px_-18px_rgba(10,11,13,0.16)]">
                            <div
                              aria-hidden="true"
                              className="card-shimmer-sweep pointer-events-none absolute inset-y-0 left-0 z-20 w-1/2 bg-gradient-to-r from-transparent via-[#00d26a]/20 to-transparent opacity-0 group-hover:opacity-100"
                            />
                            <div>
                              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b7280]">
                                <span>BETROVERSE • STUDIO</span>
                                <span>{card.code}</span>
                              </div>
                              <div className="mt-3 flex h-[185px] flex-col justify-between rounded-xl bg-[#0a0b0d] p-4 text-white">
                                <span className="h-2 w-8 rounded-full bg-[#00d26a]" />
                                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#b8ff3b]">
                                  {card.tags}
                                </p>
                              </div>
                            </div>
                            <div>
                              <h3 className="text-base font-semibold text-[#0a0b0d]">
                                {card.title}
                              </h3>
                              <p className="text-xs text-[#6b7280]">
                                {card.subtitle}
                              </p>
                              <div className="mt-3 flex items-center justify-between border-t border-black/[0.06] pt-2.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[#6b7280]">
                                <span>Flip Details</span>
                                <RotateCw className="h-3 w-3 text-[#00a854]" />
                              </div>
                            </div>
                          </div>

                          <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-[22px] border border-black/[0.08] bg-gradient-to-br from-white via-[#effdf5] to-[#f4f5f7] p-5 shadow-[0_18px_36px_-18px_rgba(10,11,13,0.2)]">
                            <div>
                              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b7280]">
                                <span>DISCIPLINE</span>
                                <span>{card.code}</span>
                              </div>
                              <h3 className="mt-4 text-lg font-semibold text-[#0a0b0d]">
                                {card.title}
                              </h3>
                              <p className="mt-3 text-xs leading-relaxed text-[#4b5563]">
                                {card.summary}
                              </p>
                            </div>
                            <Link
                              to="/portfolio"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex w-fit items-center gap-1 rounded-full bg-[#0a0b0d] px-4 py-2 text-[11px] font-medium text-white hover:bg-[#00d26a] hover:text-[#0a0b0d]"
                            >
                              <span>View Portfolio</span>
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
          </div>
        </div>

        {/* Bottom Micro Status Bar (Reference Video 1) */}
        <div className="mt-12 flex flex-col items-start justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#6b7280] sm:flex-row sm:items-center">
          <span>THE CRAFT BEHIND THE WORK</span>
          <span>HOVER TO SHIMMER &bull; CLICK / TAP TO FLIP</span>
        </div>
      </div>
    </section>
  )
}

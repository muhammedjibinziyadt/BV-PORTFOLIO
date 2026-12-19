'use client'

import Link from 'next/link'
import { ArrowUpRight, RotateCw } from 'lucide-react'
import { useState } from 'react'
import { ResponsiveImage } from './ResponsiveImage'
import { Reveal } from './Reveal'
import type { ProjectWithRelations } from '@/types/database'
import { cn } from '@/utils/cn'

interface HangingFlipCardsProps {
  projects: ProjectWithRelations[]
}

const CARD_TILTS = [
  'lg:-rotate-[2.2deg] lg:translate-y-2',
  'lg:rotate-[1.4deg] lg:-translate-y-1',
  'lg:-rotate-[1.4deg] lg:translate-y-2.5',
  'lg:rotate-[2.2deg] lg:translate-y-0',
]

const DISCIPLINE_FALLBACKS = [
  {
    code: '#01',
    title: 'Brand Identity',
    subtitle: 'Visual Systems & Direction',
    tags: ['Identity', 'Typography', 'Guidelines'],
    summary:
      'Distinctive visual identities engineered for clarity, recall, and cross-platform consistency.',
  },
  {
    code: '#02',
    title: 'Digital Showcase',
    subtitle: 'Web & Interactive Craft',
    tags: ['Architecture', 'Motion', 'Frontend'],
    summary:
      'Editorial digital experiences built with modern interactions and responsive precision.',
  },
  {
    code: '#03',
    title: 'Campaign Films',
    subtitle: 'Reels & Social Direction',
    tags: ['Storyboarding', 'Reels', 'Production'],
    summary:
      'Short-form visual storytelling designed to hold attention across social channels.',
  },
  {
    code: '#04',
    title: 'Art Direction',
    subtitle: 'Photography & Lookbooks',
    tags: ['Set Direction', 'Styling', 'Grading'],
    summary:
      'Cohesive visual worlds uniting product, space, and narrative into memorable frames.',
  },
]

function resolveProjectVisual(project: ProjectWithRelations): {
  src: string | null
  isLogoFallback: boolean
} {
  if (project.thumbnail_url) {
    return { src: project.thumbnail_url, isLogoFallback: false }
  }
  const imageMedia = project.media.find((m) => m.media_type === 'image')?.media_url
  if (imageMedia) {
    return { src: imageMedia, isLogoFallback: false }
  }
  const videoThumb = project.media.find((m) => m.thumbnail_url)?.thumbnail_url
  if (videoThumb) {
    return { src: videoThumb, isLogoFallback: false }
  }
  if (project.client?.logo_url) {
    return { src: project.client.logo_url, isLogoFallback: true }
  }
  return { src: null, isLogoFallback: false }
}

function resolveServicesList(project: ProjectWithRelations): string[] {
  const fromClient = project.client?.work_categories ?? []
  if (fromClient.length > 0) return fromClient.slice(0, 4)

  const derived: string[] = []
  if (project.category?.name) derived.push(project.category.name)
  if (project.project_type && project.project_type !== project.category?.name) {
    derived.push(project.project_type)
  }
  if (derived.length === 0) {
    derived.push('Creative Direction', 'Brand Showcase')
  }
  return derived
}

export function HangingFlipCards({ projects }: HangingFlipCardsProps) {
  const [flippedMap, setFlippedMap] = useState<Record<string, boolean>>({})
  const displayProjects = projects.slice(0, 4)
  const hasProjects = displayProjects.length > 0

  const toggleFlip = (key: string) => {
    setFlippedMap((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  return (
    <section
      id="client-portfolio-showcase"
      className="relative overflow-hidden border-y border-black/[0.06] bg-[#f4f5f7] py-16 sm:py-24 lg:py-28"
    >
      <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
        {/* Top Reference Header */}
        <Reveal className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#6b7280]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
              <span>Our Studio &mdash; Creative Showcase</span>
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
        </Reveal>

        {/* Taut Hanging Wire + Responsive Horizontal Swipe (Mobile) / 4-Column Hanging Grid (Desktop) */}
        <div className="relative mt-12 sm:mt-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-3 h-px bg-black/15"
          />

          <div
            data-hanging-track="true"
            className="flex snap-x snap-mandatory gap-5 overflow-x-auto px-1 pb-4 pt-0 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:grid md:grid-cols-2 md:gap-6 md:overflow-visible md:px-0 md:pb-2 lg:grid-cols-4"
          >
            {hasProjects
              ? displayProjects.map((project, idx) => {
                  const isFlipped = Boolean(flippedMap[project.id])
                  const { src: cover, isLogoFallback } =
                    resolveProjectVisual(project)
                  const services = resolveServicesList(project)
                  const clientName =
                    project.client?.name ?? project.client_name ?? project.title
                  const categoryLabel =
                    project.category?.name ??
                    project.project_type ??
                    project.client?.industry ??
                    'Agency Case'
                  const description =
                    project.description ||
                    project.client?.short_description ||
                    'Full project case study with creative direction, media production, and deliverables.'
                  const detailHref = project.client?.slug
                    ? `/clients/${project.client.slug}`
                    : `/portfolio/${project.slug}`
                  const caseCode = `#${String(idx + 1).padStart(2, '0')}`
                  const floatClass = isFlipped
                    ? ''
                    : idx % 2 === 0
                      ? 'lg:animate-float-slow'
                      : 'lg:animate-float-delayed'

                  return (
                    <Reveal
                      key={project.id}
                      delayMs={idx * 75}
                      className={cn(
                        'relative w-[78vw] max-w-[300px] shrink-0 snap-center pt-7 transition-transform duration-500 ease-out md:w-auto md:max-w-none',
                        !isFlipped && 'lg:hover:-translate-y-2',
                        CARD_TILTS[idx % CARD_TILTS.length],
                      )}
                    >
                      <div className={cn('relative', floatClass)}>
                        {/* Hanging Clip / Pin */}
                        <div
                          aria-hidden="true"
                          className="absolute left-1/2 -top-7 z-20 flex -translate-x-1/2 flex-col items-center"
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
                            data-flip-card={caseCode}
                            data-flipped={isFlipped ? 'true' : 'false'}
                            style={{ touchAction: 'manipulation' }}
                            className={cn(
                              'group preserve-3d relative h-[380px] w-full cursor-pointer select-none transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]',
                              isFlipped ? 'rotate-y-180' : 'rotate-y-0',
                            )}
                          >
                            {/* FRONT FACE */}
                            <div
                              className={cn(
                                'backface-hidden rotate-y-0 absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[22px] border border-black/[0.08] bg-white p-4 shadow-[0_18px_36px_-18px_rgba(10,11,13,0.2)] transition-shadow duration-300 group-hover:shadow-[0_24px_48px_-16px_rgba(10,11,13,0.28)]',
                                isFlipped
                                  ? 'pointer-events-none'
                                  : 'pointer-events-auto',
                              )}
                            >
                              {/* Hover Shimmer Sweep */}
                              <div
                                aria-hidden="true"
                                className="card-shimmer-sweep pointer-events-none absolute inset-y-0 left-0 z-20 w-1/2 bg-gradient-to-r from-transparent via-[#00d26a]/20 to-transparent opacity-0 group-hover:opacity-100"
                              />

                              <div>
                                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b7280]">
                                  <span>BETROVERSE &bull; CASE</span>
                                  <span className="font-semibold text-[#0a0b0d]">
                                    {caseCode}
                                  </span>
                                </div>

                                <div
                                  className={cn(
                                    'mt-3 h-[204px] overflow-hidden rounded-xl border border-black/[0.05]',
                                    isLogoFallback ? 'bg-[#0a0b0d]' : 'bg-[#f3f4f6]',
                                  )}
                                >
                                  {cover ? (
                                    <ResponsiveImage
                                      src={cover}
                                      alt={`${clientName} — ${project.title}`}
                                      targetWidth={600}
                                      quality={82}
                                      sizes="(max-width: 768px) 78vw, (max-width: 1024px) 50vw, 25vw"
                                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                    />
                                  ) : (
                                    <div className="flex h-full flex-col items-center justify-center bg-[#0a0b0d] p-4 text-center">
                                      <span className="mb-2 h-1.5 w-6 rounded-full bg-[#00d26a]" />
                                      <span className="text-sm font-medium text-white">
                                        {project.title}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="pt-3">
                                <h3 className="truncate text-base font-semibold tracking-tight text-[#0a0b0d]">
                                  {project.title}
                                </h3>
                                <p className="truncate text-xs text-[#6b7280]">
                                  {categoryLabel}
                                </p>
                                <div className="mt-3 flex items-center justify-between border-t border-black/[0.06] pt-2.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[#6b7280]">
                                  <span>Flip Details</span>
                                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#00d26a]/30 bg-[#00d26a]/10 text-[#00a854] transition-all duration-300 group-hover:rotate-90 group-hover:bg-[#00d26a] group-hover:text-[#0a0b0d]">
                                    <RotateCw className="h-3 w-3" />
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* BACK FACE */}
                            <div
                              className={cn(
                                'backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[22px] border border-[#00d26a]/35 bg-gradient-to-br from-white via-[#f2fdf7] to-[#f4f5f7] p-5 shadow-[0_22px_44px_-18px_rgba(10,11,13,0.24)]',
                                isFlipped
                                  ? 'pointer-events-auto'
                                  : 'pointer-events-none',
                              )}
                            >
                              <div>
                                <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b7280]">
                                  <span>BETROVERSE &bull; CASE</span>
                                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#0a0b0d]">
                                    <span>{caseCode}</span>
                                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#00d26a]/15 text-[#00a854]">
                                      <RotateCw className="h-2.5 w-2.5" />
                                    </span>
                                  </span>
                                </div>

                                <h3 className="mt-3.5 line-clamp-1 text-base font-semibold tracking-tight text-[#0a0b0d]">
                                  {clientName}
                                </h3>
                                <p className="mt-0.5 text-[11px] font-medium text-[#00a854]">
                                  {categoryLabel}
                                </p>

                                <p className="mt-3 line-clamp-3 text-xs leading-relaxed text-[#4b5563]">
                                  {description}
                                </p>

                                <div className="mt-3.5">
                                  <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#6b7280]">
                                    Services Provided
                                  </p>
                                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                                    {services.map((srv) => (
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
                                    Project Details
                                  </p>
                                  <p className="truncate text-[11px] font-semibold text-[#0a0b0d]">
                                    {project.media.length > 0
                                      ? `${project.media.length} Media Deliverable${project.media.length === 1 ? '' : 's'}`
                                      : 'Portfolio Showcase'}
                                  </p>
                                </div>

                                <Link
                                  href={detailHref}
                                  onClick={(e) => e.stopPropagation()}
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
                    </Reveal>
                  )
                })
              : DISCIPLINE_FALLBACKS.map((card, idx) => {
                  const isFlipped = Boolean(flippedMap[card.code])
                  return (
                    <Reveal
                      key={card.code}
                      delayMs={idx * 75}
                      className={cn(
                        'relative w-[78vw] max-w-[300px] shrink-0 snap-center pt-7 transition-transform duration-500 ease-out md:w-auto md:max-w-none',
                        CARD_TILTS[idx % CARD_TILTS.length],
                      )}
                    >
                      <div
                        aria-hidden="true"
                        className="absolute left-1/2 top-0 z-20 flex -translate-x-1/2 flex-col items-center"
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
                          data-flip-card={card.code}
                          data-flipped={isFlipped ? 'true' : 'false'}
                          style={{ touchAction: 'manipulation' }}
                          className={cn(
                            'group preserve-3d relative h-[370px] w-full cursor-pointer select-none transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]',
                            isFlipped ? 'rotate-y-180' : 'rotate-y-0',
                          )}
                        >
                          <div
                            className={cn(
                              'backface-hidden rotate-y-0 absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[22px] border border-black/[0.08] bg-white p-4 shadow-[0_18px_36px_-18px_rgba(10,11,13,0.16)]',
                              isFlipped
                                ? 'pointer-events-none'
                                : 'pointer-events-auto',
                            )}
                          >
                            <div
                              aria-hidden="true"
                              className="card-shimmer-sweep pointer-events-none absolute inset-y-0 left-0 z-20 w-1/2 bg-gradient-to-r from-transparent via-[#00d26a]/20 to-transparent opacity-0 group-hover:opacity-100"
                            />
                            <div>
                              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b7280]">
                                <span>BETROVERSE &bull; CASE</span>
                                <span>{card.code}</span>
                              </div>
                              <div className="mt-3 flex h-[196px] flex-col justify-between rounded-xl bg-[#0a0b0d] p-4 text-white">
                                <span className="h-2 w-8 rounded-full bg-[#00d26a]" />
                                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#b8ff3b]">
                                  {card.tags.join(' / ')}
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
                                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#00d26a]/30 bg-[#00d26a]/10 text-[#00a854]">
                                  <RotateCw className="h-3 w-3" />
                                </span>
                              </div>
                            </div>
                          </div>

                          <div
                            className={cn(
                              'backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-[22px] border border-[#00d26a]/35 bg-gradient-to-br from-white via-[#f2fdf7] to-[#f4f5f7] p-5 shadow-[0_18px_36px_-18px_rgba(10,11,13,0.2)]',
                              isFlipped
                                ? 'pointer-events-auto'
                                : 'pointer-events-none',
                            )}
                          >
                            <div>
                              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b7280]">
                                <span>BETROVERSE &bull; CASE</span>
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
                              href="/portfolio"
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex w-fit items-center gap-1 rounded-full bg-[#0a0b0d] px-4 py-2 text-[11px] font-semibold text-white hover:bg-[#00d26a] hover:text-[#0a0b0d]"
                            >
                              <span>View Portfolio</span>
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </Link>
                          </div>
                        </div>
                      </div>
                    </Reveal>
                  )
                })}
          </div>
        </div>

        {/* Bottom Micro Status Bar */}
        <div className="mt-10 flex flex-col items-start justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#6b7280] sm:mt-12 sm:flex-row sm:items-center">
          <span>THE CRAFT BEHIND THE WORK</span>
          <span className="md:hidden">SWIPE CARDS &bull; TAP TO FLIP</span>
          <span className="hidden md:inline">
            HOVER TO SHIMMER &bull; CLICK / TAP TO FLIP
          </span>
        </div>
      </div>
    </section>
  )
}

import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { ResponsiveImage } from './ResponsiveImage'
import type { ProjectWithRelations } from '@/types/database'
import { cn } from '@/utils/cn'

interface FannedProjectDeckProps {
  projects: ProjectWithRelations[]
}

const DECK_TRANSFORMS = [
  '-rotate-12 -translate-x-28 translate-y-6 z-10',
  '-rotate-6 -translate-x-14 translate-y-2 z-20',
  'rotate-0 translate-y-0 z-30 scale-[1.03]',
  'rotate-6 translate-x-14 translate-y-2 z-20',
  'rotate-12 translate-x-28 translate-y-6 z-10',
]

const EMPTY_SLOTS = [
  { code: '01', label: 'Brand Identity', tone: 'bg-[#0a0b0d] text-white' },
  { code: '02', label: 'Visual Campaigns', tone: 'bg-[#f3f4f6] text-[#0a0b0d]' },
  { code: '03', label: 'Betroverse Studio', tone: 'bg-[#00d26a] text-[#0a0b0d]' },
  { code: '04', label: 'Motion & Reels', tone: 'bg-[#f3f4f6] text-[#0a0b0d]' },
  { code: '05', label: 'Digital Systems', tone: 'bg-[#0a0b0d] text-white' },
]

export function FannedProjectDeck({ projects }: FannedProjectDeckProps) {
  const deckProjects = projects.slice(0, 5)
  const hasProjects = deckProjects.length > 0

  return (
    <div className="relative mx-auto mt-10 flex w-full max-w-[760px] flex-col items-center">
      {/* Floating Context Pills (Reference Video 2) */}
      <div className="pointer-events-none relative hidden w-full justify-between px-8 sm:flex">
        <span className="animate-float-slow inline-flex items-center gap-1.5 rounded-full bg-[#0a0b0d] px-3.5 py-1.5 text-xs font-medium text-white shadow-lg">
          <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
          {hasProjects && deckProjects[0]?.category
            ? `@${deckProjects[0].category.slug}`
            : '@betroverse'}
        </span>
        <span className="animate-float-delayed inline-flex items-center gap-1.5 rounded-full bg-[#b8ff3b] px-3.5 py-1.5 text-xs font-semibold text-[#0a0b0d] shadow-md">
          {hasProjects && deckProjects[deckProjects.length - 1]?.project_type
            ? `@${deckProjects[deckProjects.length - 1].project_type}`
            : '@creative-direction'}
        </span>
      </div>

      {/* Desktop Fanned Deck */}
      <div className="relative mt-4 hidden h-[265px] w-full items-center justify-center sm:flex">
        {hasProjects
          ? deckProjects.map((project, idx) => {
              const offsetIndex =
                deckProjects.length === 1
                  ? 2
                  : Math.min(idx, DECK_TRANSFORMS.length - 1)
              const cover =
                project.thumbnail_url ??
                project.media.find((m) => m.media_type === 'image')?.media_url ??
                project.media.find((m) => m.thumbnail_url)?.thumbnail_url ??
                null

              return (
                <Link
                  key={project.id}
                  href="/clients"
                  aria-label={`Explore Betroverse Client Portfolios (${project.title})`}
                  className={cn(
                    'group absolute flex h-[220px] w-[188px] cursor-pointer flex-col justify-between overflow-hidden rounded-[22px] border border-black/[0.08] bg-white shadow-[0_18px_40px_-15px_rgba(10,11,13,0.22)] transition-all duration-500 ease-out hover:z-40 hover:-translate-y-4 hover:rotate-0 hover:scale-105',
                    DECK_TRANSFORMS[offsetIndex],
                  )}
                >
                  {cover ? (
                    <ResponsiveImage
                      src={cover}
                      alt={`${project.title} — ${project.category?.name ?? 'Betroverse showcase'}`}
                      targetWidth={500}
                      quality={82}
                      priority={idx === 2}
                      sizes="200px"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full flex-col justify-between bg-[#0a0b0d] p-4 text-white">
                      <span className="font-mono text-[10px] uppercase tracking-widest text-[#00d26a]">
                        {project.category?.name ?? 'Showcase'}
                      </span>
                      <span className="text-sm font-semibold leading-snug">
                        {project.title}
                      </span>
                    </div>
                  )}

                  <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-black/75 via-black/25 to-transparent p-3.5 text-white opacity-0 transition-opacity duration-300 group-hover:opacity-100">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">
                        {project.title}
                      </p>
                      {project.client_name && (
                        <p className="truncate text-[10px] text-white/75">
                          {project.client_name}
                        </p>
                      )}
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#b8ff3b]" />
                  </div>
                </Link>
              )
            })
          : EMPTY_SLOTS.map((slot, idx) => (
              <Link
                key={slot.code}
                href="/clients"
                aria-label={`Explore Betroverse Client Portfolio Showcase — ${slot.label}`}
                className={cn(
                  'group absolute flex h-[220px] w-[188px] cursor-pointer flex-col justify-between rounded-[22px] border border-black/[0.08] p-5 shadow-[0_18px_40px_-15px_rgba(10,11,13,0.16)] transition-all duration-500 hover:z-40 hover:-translate-y-3 hover:rotate-0 hover:scale-105',
                  slot.tone,
                  DECK_TRANSFORMS[idx],
                )}
              >
                <span className="font-mono text-[11px] opacity-60">
                  {slot.code}
                </span>
                <div>
                  <span className="mb-2 block h-1.5 w-6 rounded-full bg-[#00d26a]" />
                  <p className="text-sm font-semibold leading-tight">
                    {slot.label}
                  </p>
                </div>
              </Link>
            ))}
      </div>

      {/* Mobile Horizontal Scroll Deck */}
      <div className="mt-4 flex w-full snap-x snap-mandatory gap-3 overflow-x-auto pb-2 sm:hidden">
        {hasProjects
          ? deckProjects.map((project) => {
              const cover =
                project.thumbnail_url ??
                project.media.find((m) => m.media_type === 'image')?.media_url ??
                null
              return (
                <Link
                  key={project.id}
                  href="/clients"
                  aria-label={`Explore Betroverse Client Portfolios (${project.title})`}
                  className="relative h-52 w-44 shrink-0 snap-center overflow-hidden rounded-2xl border border-black/10 bg-[#0a0b0d]"
                >
                  {cover ? (
                    <ResponsiveImage
                      src={cover}
                      alt={project.title}
                      targetWidth={420}
                      quality={80}
                      sizes="180px"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-end p-4 text-sm font-semibold text-white">
                      {project.title}
                    </div>
                  )}
                </Link>
              )
            })
          : EMPTY_SLOTS.slice(0, 3).map((slot) => (
              <Link
                key={slot.code}
                href="/clients"
                aria-label={`Explore Betroverse Client Portfolio Showcase — ${slot.label}`}
                className={cn(
                  'flex h-48 w-40 shrink-0 snap-center flex-col justify-between rounded-2xl border border-black/10 p-4',
                  slot.tone,
                )}
              >
                <span className="font-mono text-[10px] opacity-60">
                  {slot.code}
                </span>
                <p className="text-xs font-semibold">{slot.label}</p>
              </Link>
            ))}
      </div>
    </div>
  )
}

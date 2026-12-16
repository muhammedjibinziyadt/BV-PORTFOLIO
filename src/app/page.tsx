import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, Film, Layers, Sparkles } from 'lucide-react'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { FannedProjectDeck } from '@/components/portfolio/FannedProjectDeck'
import { FeaturedBannerSlider } from '@/components/portfolio/FeaturedBannerSlider'
import { HangingFlipCards } from '@/components/portfolio/HangingFlipCards'
import { ResponsiveImage } from '@/components/portfolio/ResponsiveImage'
import { Reveal } from '@/components/portfolio/Reveal'
import { SpotlightMosaic } from '@/components/portfolio/SpotlightMosaic'
import { VideoEmbedPlayer } from '@/components/portfolio/VideoEmbedPlayer'
import { VideoShowcaseCard } from '@/components/portfolio/VideoShowcaseCard'
import {
  buildNextMetadata,
  buildOrganizationJsonLd,
  getSiteBaseUrl,
  truncateSeoDescription,
} from '@/lib/seo/metadata'
import { fetchShowcaseHomeData } from '@/lib/server/public.functions'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const data = await fetchShowcaseHomeData()
  const settings = data.siteSettings
  const title =
    settings?.site_title ?? 'BETROVERSE — Creative & Digital Agency Showcase'
  const description = truncateSeoDescription(
    settings?.hero_description,
    'Betroverse is a creative agency crafting brand identities, digital experiences, motion, and visual storytelling.',
  )
  const leadProject = data.featuredProjects[0] ?? data.projects[0]
  const ogImage =
    leadProject?.og_image_url ??
    leadProject?.thumbnail_url ??
    leadProject?.media?.find((m) => m.media_type === 'image')?.media_url ??
    null

  return buildNextMetadata({
    title,
    description,
    path: '/',
    siteName: settings?.brand_name ?? 'Betroverse',
    imageUrl: ogImage,
  })
}

export default async function HomePage() {
  const {
    configured,
    siteSettings,
    categories,
    featuredProjects,
    projects,
    showcaseVideos,
  } = await fetchShowcaseHomeData()

  const heroProjects = featuredProjects.length > 0 ? featuredProjects : projects
  const selectedWorks = projects.slice(0, 4)
  const firstVideoMedia =
    showcaseVideos[0] ??
    projects.flatMap((p) => p.media).find((m) => m.media_type === 'video')

  const baseUrl = getSiteBaseUrl()
  const jsonLd = buildOrganizationJsonLd(siteSettings, baseUrl)

  return (
    <div className="min-h-screen bg-[#fafafb] text-[#0a0b0d]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c'),
        }}
      />
      <SiteHeader brandName={siteSettings.brand_name} />

      <main id="main-content">
        {/* 1. MAIN HERO SECTION */}
        <section className="relative overflow-hidden pb-20 pt-14 sm:pb-28 sm:pt-20">
          <div className="mx-auto max-w-[1320px] px-5 text-center sm:px-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.08] bg-white px-3.5 py-1 text-[11px] font-medium text-[#0a0b0d] shadow-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
              <span>{siteSettings.hero_badge}</span>
            </div>

            <h1 className="mx-auto mt-6 max-w-3xl text-4xl font-semibold tracking-[-0.035em] text-[#0a0b0d] sm:text-6xl lg:text-[68px] lg:leading-[1.04]">
              {siteSettings.hero_headline_primary}{' '}
              <span className="text-[#6b7280]">
                {siteSettings.hero_headline_secondary}
              </span>
            </h1>

            {/* Signature Fanned Project Deck */}
            <FannedProjectDeck projects={heroProjects} />

            <p className="mx-auto mt-10 max-w-md text-sm leading-relaxed text-[#6b7280] sm:text-[15px]">
              {siteSettings.hero_description}
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/portfolio"
                className="inline-flex items-center gap-2 rounded-full bg-[#0a0b0d] px-6 py-3 text-xs font-semibold text-white transition-all hover:bg-[#00d26a] hover:text-[#0a0b0d]"
              >
                <span>Explore Portfolio</span>
                <ArrowUpRight className="h-4 w-4" />
              </Link>
              <Link
                href="/#contact"
                className="inline-flex items-center gap-2 rounded-full border border-black/12 bg-white px-6 py-3 text-xs font-semibold text-[#0a0b0d] transition-colors hover:border-black/30"
              >
                <span>Start a Project</span>
              </Link>
            </div>
          </div>
        </section>

        {/* 2. ASYMMETRIC SHOWCASE INTRO + STAGGERED PREVIEW */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto grid max-w-[1320px] items-center gap-12 px-5 sm:px-8 lg:grid-cols-12">
            <Reveal className="lg:col-span-5">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6b7280]">
                Creative Direction
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-[#0a0b0d] sm:text-5xl sm:leading-[1.08]">
                Design, Story,{' '}
                <span className="text-[#6b7280]">&amp; measurable impact.</span>
              </h2>
              <p className="mt-5 max-w-md text-sm leading-relaxed text-[#6b7280]">
                From identity architecture to high-retention short-form films and
                web launches, every project is structured for visual distinction.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/portfolio"
                  className="inline-flex items-center gap-2 rounded-full bg-[#0a0b0d] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#00d26a] hover:text-[#0a0b0d]"
                >
                  <span>View All Works</span>
                </Link>
                <Link
                  href="/#agency-process"
                  className="inline-flex items-center gap-1.5 rounded-full border border-black/12 bg-white px-5 py-2.5 text-xs font-medium text-[#0a0b0d] hover:border-black/30"
                >
                  <span>Our Process</span>
                </Link>
              </div>
            </Reveal>

            <Reveal delayMs={120} className="lg:col-span-7">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
                {(projects.length > 0 ? projects.slice(0, 3) : [null, null, null]).map(
                  (project, idx) => {
                    const cover =
                      project?.thumbnail_url ??
                      project?.media.find((m) => m.media_type === 'image')
                        ?.media_url ??
                      null
                    const offsetClass =
                      idx === 1
                        ? 'sm:-translate-y-6'
                        : idx === 2
                          ? 'sm:translate-y-4'
                          : ''

                    return project ? (
                      <Link
                        key={project.id}
                        href={`/portfolio/${project.slug}`}
                        className={`group relative aspect-[4/5] overflow-hidden rounded-[22px] border border-black/[0.06] bg-white shadow-sm transition-transform duration-500 hover:-translate-y-2 ${offsetClass}`}
                      >
                        {cover ? (
                          <ResponsiveImage
                            src={cover}
                            alt={`${project.title} showcase preview`}
                            targetWidth={600}
                            quality={82}
                            sizes="(max-width: 640px) 50vw, 240px"
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full items-end bg-[#0a0b0d] p-5 text-white">
                            <span className="text-sm font-semibold">
                              {project.title}
                            </span>
                          </div>
                        )}
                        <span className="absolute left-3 top-3 rounded-full bg-[#0a0b0d]/85 px-2.5 py-1 text-[10px] font-medium text-[#b8ff3b] backdrop-blur-sm">
                          @{project.category?.slug ?? 'work'}
                        </span>
                      </Link>
                    ) : (
                      <div
                        key={idx}
                        className={`flex aspect-[4/5] flex-col justify-between rounded-[22px] border border-black/[0.07] p-5 ${
                          idx === 1
                            ? 'bg-[#0a0b0d] text-white'
                            : idx === 2
                              ? 'bg-[#b8ff3b] text-[#0a0b0d]'
                              : 'bg-[#f3f4f6] text-[#0a0b0d]'
                        } ${offsetClass}`}
                      >
                        <span className="font-mono text-[10px] uppercase tracking-[0.14em] opacity-65">
                          0{idx + 1} / Slot
                        </span>
                        <p className="text-sm font-semibold">
                          {idx === 0
                            ? 'Brand Architecture'
                            : idx === 1
                              ? 'Motion & Reels'
                              : 'Digital Product'}
                        </p>
                      </div>
                    )
                  },
                )}
              </div>
            </Reveal>
          </div>
        </section>

        {/* 3. FEATURED PROJECTS BANNER + CATEGORY SHOWCASE */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
            <Reveal>
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6b7280]">
                    Featured Case Studies
                  </p>
                  <h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-[#0a0b0d] sm:text-5xl">
                    Work built to{' '}
                    <span className="text-[#6b7280]">stand apart.</span>
                  </h2>
                </div>
                <Link
                  href="/portfolio"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0a0b0d] hover:text-[#00a854]"
                >
                  <span>All Projects</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="mt-8">
                <FeaturedBannerSlider projects={featuredProjects} />
              </div>
            </Reveal>

            {/* Category Showcase Strip */}
            <div className="mt-12 border-t border-black/[0.06] pt-8">
              <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
                <p className="text-xs font-medium text-[#6b7280]">
                  Explore by discipline &amp; category
                </p>
                <div className="flex flex-wrap items-center gap-2.5">
                  {categories.length > 0 ? (
                    categories.map((category) => (
                      <Link
                        key={category.id}
                        href={`/portfolio?category=${encodeURIComponent(category.slug)}`}
                        className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-4 py-2 text-xs font-medium text-[#0a0b0d] transition-all hover:border-[#00d26a] hover:bg-[#0a0b0d] hover:text-white"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
                        <span>{category.name}</span>
                      </Link>
                    ))
                  ) : (
                    <span className="text-xs text-[#6b7280]">
                      {configured
                        ? 'Add active categories in the Admin Studio to enable dynamic discipline filters.'
                        : 'Connect Supabase (.env.local / Vercel env) to load live agency categories and projects.'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 4. HANGING 3D FLIP CREATIVE SHOWCASE */}
        <HangingFlipCards projects={projects} />

        {/* 5. EDITORIAL BENTO STORYTELLING / PROCESS */}
        <section id="agency-process" className="py-20 sm:py-28">
          <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
            <Reveal className="text-center">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6b7280]">
                Our Storytelling
              </p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.03em] text-[#0a0b0d] sm:text-5xl">
                Every brand{' '}
                <span className="text-[#6b7280]">tells a story.</span>
              </h2>
            </Reveal>

            <div className="mt-12 grid gap-5 lg:grid-cols-12">
              <Reveal className="flex flex-col justify-between rounded-[26px] border border-black/[0.06] bg-[#f3f4f6] p-7 sm:p-9 lg:col-span-6">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-[11px] font-medium text-[#0a0b0d]">
                    <Layers className="h-3.5 w-3.5 text-[#00a854]" />
                    <span>Strategy &amp; Systems</span>
                  </div>
                  <h3 className="mt-6 text-2xl font-semibold tracking-tight text-[#0a0b0d]">
                    Clarity before pixels.
                  </h3>
                  <p className="mt-2.5 max-w-md text-sm leading-relaxed text-[#6b7280]">
                    We distill brand positioning, visual hierarchy, and audience
                    behavior into cohesive design systems that scale effortlessly.
                  </p>
                </div>
                <div className="mt-8 flex items-center justify-between border-t border-black/[0.06] pt-5 text-xs font-medium text-[#0a0b0d]">
                  <span>01 &mdash; Discovery &amp; Direction</span>
                  <span className="h-2 w-2 rounded-full bg-[#00d26a]" />
                </div>
              </Reveal>

              <Reveal
                delayMs={90}
                className="flex flex-col justify-between rounded-[26px] bg-[#0a0b0d] p-7 text-white sm:p-9 lg:col-span-6"
              >
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-[#b8ff3b]">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Where Art Breathes Commerce</span>
                  </div>
                  <h3 className="mt-6 text-2xl font-semibold tracking-tight">
                    Editorial craft built for real conversion.
                  </h3>
                  <p className="mt-2.5 max-w-md text-sm leading-relaxed text-neutral-400">
                    Visual elegance paired with crisp interactive execution across
                    web platforms, launch campaigns, and brand touchpoints.
                  </p>
                </div>
                <div className="mt-8 flex items-center justify-between border-t border-white/10 pt-5 text-xs font-medium text-neutral-300">
                  <span>02 &mdash; Identity &amp; Digital Craft</span>
                  <span className="rounded-full bg-[#00d26a] px-2.5 py-0.5 text-[10px] font-semibold text-[#0a0b0d]">
                    BETROVERSE
                  </span>
                </div>
              </Reveal>

              <Reveal
                delayMs={120}
                className="flex flex-col justify-between rounded-[26px] border border-black/[0.06] bg-white p-7 sm:p-9 lg:col-span-7"
              >
                <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                  <div className="max-w-md">
                    <div className="inline-flex items-center gap-2 rounded-full bg-[#f3f4f6] px-3 py-1 text-[11px] font-medium text-[#0a0b0d]">
                      <Film className="h-3.5 w-3.5 text-[#00a854]" />
                      <span>Motion &amp; Social Reels</span>
                    </div>
                    <h3 className="mt-4 text-2xl font-semibold tracking-tight text-[#0a0b0d]">
                      Native vertical &amp; campaign storytelling.
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#6b7280]">
                      Every published Instagram Reel, Post, YouTube, and Vimeo
                      deliverable integrates directly into our case showcases.
                    </p>
                  </div>
                  {firstVideoMedia && (
                    <div className="w-full max-w-[240px] shrink-0">
                      <VideoEmbedPlayer media={firstVideoMedia} />
                    </div>
                  )}
                </div>
              </Reveal>

              <Reveal
                delayMs={160}
                className="flex flex-col justify-between rounded-[26px] bg-[#b8ff3b] p-7 text-[#0a0b0d] sm:p-9 lg:col-span-5"
              >
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#0a0b0d]/70">
                    03 &mdash; Launch &amp; Scale
                  </p>
                  <h3 className="mt-4 text-2xl font-semibold tracking-tight">
                    Built for desktop, mobile, and culture.
                  </h3>
                </div>
                <Link
                  href="/portfolio"
                  className="mt-8 inline-flex w-fit items-center gap-2 rounded-full bg-[#0a0b0d] px-5 py-2.5 text-xs font-semibold text-white transition-transform hover:scale-105"
                >
                  <span>Browse Showcase</span>
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </Reveal>
            </div>
          </div>
        </section>

        {/* 6. SELECTED WORKS HORIZONTAL ROW */}
        <section id="selected-works" className="border-t border-black/[0.06] py-20 sm:py-24">
          <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6b7280]">
                  Selected Works
                </p>
                <h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-[#0a0b0d] sm:text-4xl">
                  Curated agency archive.
                </h2>
              </div>
              <Link
                href="/portfolio"
                className="inline-flex w-fit items-center gap-2 rounded-full bg-[#0a0b0d] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#00d26a] hover:text-[#0a0b0d]"
              >
                <span>View Gallery</span>
                <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>

            {selectedWorks.length > 0 ? (
              <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {selectedWorks.map((project) => {
                  const cover =
                    project.thumbnail_url ??
                    project.media.find((m) => m.media_type === 'image')
                      ?.media_url ??
                    project.media.find((m) => m.thumbnail_url)?.thumbnail_url ??
                    null

                  return (
                    <Link
                      key={project.id}
                      href={`/portfolio/${project.slug}`}
                      className="group block"
                    >
                      <div className="relative aspect-[4/5] overflow-hidden rounded-[22px] border border-black/[0.06] bg-[#f3f4f6]">
                        {cover ? (
                          <ResponsiveImage
                            src={cover}
                            alt={project.title}
                            targetWidth={640}
                            quality={82}
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center bg-[#0a0b0d] p-6 text-center text-sm font-semibold text-white">
                            {project.title}
                          </div>
                        )}
                      </div>
                      <div className="mt-3.5 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-[#0a0b0d] group-hover:text-[#00a854]">
                            {project.title}
                          </h3>
                          <p className="truncate text-xs text-[#6b7280]">
                            {project.category?.name ??
                              project.client_name ??
                              'Case Study'}
                          </p>
                        </div>
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-[#6b7280] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#0a0b0d]" />
                      </div>
                    </Link>
                  )
                })}
              </div>
            ) : (
              <div className="mt-10 rounded-[24px] border border-dashed border-black/15 bg-white p-10 text-center">
                <p className="text-sm font-medium text-[#0a0b0d]">
                  No published projects yet.
                </p>
                <p className="mt-1.5 text-xs text-[#6b7280]">
                  {configured
                    ? 'Sign in to the Admin Studio to publish your first project.'
                    : 'Add your Supabase credentials in .env.local or Vercel and publish projects from /admin.'}
                </p>
                <Link
                  href="/admin"
                  className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#0a0b0d] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#00d26a] hover:text-[#0a0b0d]"
                >
                  <span>Go to Admin Studio</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* 7. SPOTLIGHT MOSAIC */}
        {projects.length > 0 && (
          <section className="py-12 sm:py-20">
            <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
              <SpotlightMosaic projects={projects} />
            </div>
          </section>
        )}

        {/* 7b. FEATURED VIDEO & REEL SHOWCASE */}
        {showcaseVideos.length > 0 && (
          <section className="border-t border-black/[0.06] py-16 sm:py-24">
            <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6b7280]">
                    Motion &amp; Reels
                  </p>
                  <h2 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-[#0a0b0d] sm:text-4xl">
                    Featured video productions.
                  </h2>
                </div>
                <Link
                  href="/portfolio"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0a0b0d] hover:text-[#00a854]"
                >
                  <span>Explore Full Showcase</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {showcaseVideos.slice(0, 3).map((video) => (
                  <VideoShowcaseCard key={video.id} video={video} />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 8. AGENCY INTRODUCTION + KINETIC GREEN MARQUEE */}
        <section id="agency-intro" className="py-16 sm:py-24">
          <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
            <div className="overflow-hidden rounded-[28px] bg-[#b8ff3b] py-6 text-[#0a0b0d] shadow-sm sm:py-8">
              <div className="animate-marquee flex items-center gap-8 whitespace-nowrap text-2xl font-semibold tracking-[-0.03em] sm:text-4xl">
                {[0, 1].map((dup) => (
                  <div key={dup} className="flex items-center gap-8 pr-8">
                    {siteSettings.marquee_items.map((label) => (
                      <span
                        key={`${dup}-${label}`}
                        className="inline-flex items-center gap-8"
                      >
                        <span>{label}</span>
                        <span className="h-2.5 w-2.5 rounded-full bg-[#0a0b0d]" />
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-12 lg:items-center">
              <div className="lg:col-span-6">
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6b7280]">
                  About {siteSettings.brand_name}
                </p>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#0a0b0d] sm:text-4xl">
                  {siteSettings.agency_intro_heading}
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-[#6b7280] lg:col-span-6">
                {siteSettings.agency_description}
              </p>
            </div>
          </div>
        </section>

        {/* 9. SPLIT DUAL CONTACT & ARCHIVE CARDS */}
        <section id="contact" className="pb-20 pt-4 sm:pb-28">
          <div className="mx-auto grid max-w-[1320px] gap-6 px-5 sm:px-8 md:grid-cols-2">
            <div className="flex min-h-[300px] flex-col justify-between rounded-[28px] bg-[#0a0b0d] p-8 text-white sm:p-10">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-[#b8ff3b]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
                  New Commissions
                </span>
                <h3 className="mt-6 text-3xl font-semibold tracking-tight sm:text-4xl">
                  {siteSettings.contact_heading}
                </h3>
                <p className="mt-3 max-w-sm text-sm text-neutral-400">
                  {siteSettings.contact_description}
                </p>
              </div>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <a
                  href={`mailto:${siteSettings.contact_email}`}
                  className="inline-flex items-center gap-2 rounded-full bg-[#00d26a] px-6 py-3 text-xs font-semibold text-[#0a0b0d] transition-transform hover:scale-105"
                >
                  <span>Let&apos;s Talk</span>
                  <ArrowUpRight className="h-4 w-4" />
                </a>
                {siteSettings.contact_phone && (
                  <a
                    href={`tel:${siteSettings.contact_phone}`}
                    className="rounded-full border border-white/15 px-5 py-3 text-xs font-medium text-white hover:bg-white/10"
                  >
                    {siteSettings.contact_phone}
                  </a>
                )}
              </div>
            </div>

            <div className="flex min-h-[300px] flex-col justify-between rounded-[28px] border border-black/[0.08] bg-white p-8 text-[#0a0b0d] sm:p-10">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#f3f4f6] px-3 py-1 text-[11px] font-medium text-[#0a0b0d]">
                  Complete Archive
                </span>
                <h3 className="mt-6 text-3xl font-semibold tracking-tight sm:text-4xl">
                  Archive of all creative works.
                </h3>
                <p className="mt-3 max-w-sm text-sm text-[#6b7280]">
                  Filter by discipline, explore visual galleries, and watch
                  campaign reels across every {siteSettings.brand_name} case study.
                </p>
              </div>
              <div className="mt-8">
                <Link
                  href="/portfolio"
                  className="inline-flex items-center gap-2 rounded-full bg-[#0a0b0d] px-6 py-3 text-xs font-semibold text-white transition-colors hover:bg-[#00d26a] hover:text-[#0a0b0d]"
                >
                  <span>Explore Archive</span>
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter siteSettings={siteSettings} />
    </div>
  )
}

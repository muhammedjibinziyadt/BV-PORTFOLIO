import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { HangingFlipCards } from '@/components/portfolio/HangingFlipCards'
import { HeroVideoShowcase } from '@/components/portfolio/HeroVideoShowcase'
import { ReelsGallery } from '@/components/portfolio/ReelsGallery'
import { SpotlightMosaic } from '@/components/portfolio/SpotlightMosaic'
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
    clients,
    featuredProjects,
    projects,
    showcaseVideos,
    heroVideos,
  } = await fetchShowcaseHomeData()

  const heroProjects = featuredProjects.length > 0 ? featuredProjects : projects
  const leftPillLabel =
    heroProjects[0]?.category?.slug
      ? `@${heroProjects[0].category.slug}`
      : '@betroverse'
  const rightPillLabel =
    heroProjects[heroProjects.length - 1]?.project_type
      ? `@${heroProjects[heroProjects.length - 1].project_type}`
      : '@creative-direction'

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
        <section className="relative overflow-hidden pb-14 pt-14 sm:pb-20 sm:pt-20">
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

            {/* Hero Video Showcase (Replaced Stacked Client Card Visual) */}
            <HeroVideoShowcase
              videos={heroVideos}
              leftPillLabel={leftPillLabel}
              rightPillLabel={rightPillLabel}
            />

            <p className="mx-auto mt-10 max-w-md text-sm leading-relaxed text-[#6b7280] sm:text-[15px]">
              {siteSettings.hero_description}
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/portfolio"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#0a0b0d] px-6 py-3 text-xs font-semibold text-white transition-colors hover:bg-[#00d26a] hover:text-[#0a0b0d]"
              >
                <span>Explore Portfolio</span>
                <ArrowUpRight className="h-4 w-4" />
              </Link>
              <Link
                href="/clients"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-black/12 bg-white px-6 py-3 text-xs font-semibold text-[#0a0b0d] transition-colors hover:border-black/30"
              >
                <span>Client Showcase</span>
              </Link>
            </div>
          </div>
        </section>

        {/* 2. CATEGORY SHOWCASE STRIP */}
        <section className="border-t border-black/[0.06] py-6 sm:py-10">
          <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center sm:gap-6">
              <p className="shrink-0 text-xs font-medium text-[#6b7280]">
                Explore by discipline &amp; category
              </p>
              <div className="-mx-5 flex flex-nowrap items-center gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:flex-wrap sm:gap-2.5 sm:overflow-visible sm:px-0 sm:pb-0">
                {categories.length > 0 ? (
                  categories.map((category) => (
                    <Link
                      key={category.id}
                      href={`/portfolio?category=${encodeURIComponent(category.slug)}`}
                      prefetch={false}
                      className="inline-flex min-h-[40px] shrink-0 items-center gap-2 rounded-full border border-black/10 bg-white px-4 py-2 text-xs font-medium text-[#0a0b0d] transition-colors hover:border-[#00d26a] hover:bg-[#0a0b0d] hover:text-white"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
                      <span>{category.name}</span>
                    </Link>
                  ))
                ) : (
                  <span className="text-xs text-[#6b7280]">
                    {configured
                      ? 'Add active categories in the Admin Studio to enable dynamic discipline filters.'
                      : 'Configure MONGODB_URI (.env.local / Vercel env) to load live agency categories and projects.'}
                  </span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* 3. HANGING 3D FLIP CLIENT PORTFOLIO SHOWCASE (ALL ACTIVE CLIENTS) */}
        <HangingFlipCards clients={clients} projects={projects} />

        {/* 4. SPOTLIGHT MOSAIC */}
        {projects.length > 0 && (
          <section className="cv-auto py-12 sm:py-20">
            <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
              <SpotlightMosaic projects={projects} />
            </div>
          </section>
        )}

        {/* 5. FEATURED VIDEO & REEL SHOWCASE */}
        {showcaseVideos.length > 0 && (
          <section className="cv-auto border-t border-black/[0.06] py-16 sm:py-24">
            <div className="mx-auto max-w-[1320px] px-5 sm:px-8">
              <ReelsGallery
                videos={showcaseVideos}
                eyebrow="Motion & Reels"
                heading="Featured video productions."
                description="Official Instagram Reel embeds and motion highlights selected from published studio works."
                showClientLinks
                rightSlot={
                  <Link
                    href="/portfolio"
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-semibold text-[#b8ff3b] transition-colors hover:border-[#00d26a] hover:bg-white/10"
                  >
                    <span>Explore All</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                }
              />
            </div>
          </section>
        )}
      </main>

      <SiteFooter siteSettings={siteSettings} />
    </div>
  )
}

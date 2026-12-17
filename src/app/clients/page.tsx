import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft, ArrowUpRight, Film, Sparkles } from 'lucide-react'
import { FeaturedVideoCard } from '@/components/clients/FeaturedVideoCard'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { ResponsiveImage } from '@/components/portfolio/ResponsiveImage'
import { buildNextMetadata, truncateSeoDescription } from '@/lib/seo/metadata'
import { fetchClientsShowcaseData } from '@/lib/server/public.functions'

export const dynamic = 'force-dynamic'

export async function generateMetadata(): Promise<Metadata> {
  const { siteSettings } = await fetchClientsShowcaseData()
  const brand = siteSettings?.brand_name ?? 'Betroverse'
  return buildNextMetadata({
    title: `Client Portfolio Showcase — ${brand}`,
    description: truncateSeoDescription(
      siteSettings?.agency_description,
      `Explore creative campaigns, branding, posters, and video reels crafted for ${brand} clients.`,
    ),
    path: '/clients',
    siteName: brand,
  })
}

function getInitials(name: string): string {
  return name
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export default async function ClientsShowcasePage() {
  const { configured, siteSettings, clients, featuredVideos } =
    await fetchClientsShowcaseData()

  return (
    <div className="min-h-screen bg-[#fafafb] text-[#0a0b0d]">
      <SiteHeader brandName={siteSettings.brand_name} />

      <main
        id="main-content"
        className="mx-auto max-w-[1320px] px-5 pb-24 pt-12 sm:px-8 sm:pt-16"
      >
        {/* Top Breadcrumb & Editorial Header */}
        <div className="border-b border-black/[0.06] pb-10">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-4 py-1.5 text-xs font-medium text-[#0a0b0d] transition-colors hover:border-black/25"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Showcase</span>
          </Link>

          <div className="mt-8 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div>
              <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#6b7280]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
                {siteSettings.brand_name} Partner Roster
              </p>
              <h1 className="mt-3 text-4xl font-semibold tracking-[-0.035em] text-[#0a0b0d] sm:text-6xl">
                Client Portfolio{' '}
                <span className="text-[#6b7280]">Showcase.</span>
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <span className="rounded-full border border-black/10 bg-white px-4 py-2 font-mono text-xs text-[#0a0b0d]">
                {clients.length} Client Partner{clients.length === 1 ? '' : 's'}
              </span>
              {featuredVideos.length > 0 && (
                <a
                  href="#featured-viral-works"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0a0b0d] px-4 py-2 text-xs font-semibold text-[#b8ff3b] transition-colors hover:bg-[#00d26a] hover:text-[#0a0b0d]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Featured Reels ({featuredVideos.length})</span>
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Dynamic Client Gallery Grid (All active client records from Supabase) */}
        {clients.length > 0 ? (
          <section className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {clients.map((client, idx) => {
              const totalWorks =
                client.published_media_count || client.published_projects_count
              return (
                <Link
                  key={client.id}
                  href={`/clients/${client.slug}`}
                  className="group flex flex-col justify-between overflow-hidden rounded-[26px] border border-black/[0.07] bg-white p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-[#00d26a]/60 hover:shadow-[0_24px_50px_-20px_rgba(10,11,13,0.18)]"
                >
                  <div>
                    {/* Visual Header: Logo + Index + Works Count */}
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-black/[0.08] bg-[#0a0b0d] text-white">
                        {client.logo_url ? (
                          <ResponsiveImage
                            src={client.logo_url}
                            alt={`${client.name} logo`}
                            targetWidth={240}
                            quality={88}
                            sizes="64px"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <span className="font-mono text-base font-semibold tracking-tight text-[#b8ff3b]">
                            {getInitials(client.name)}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-col items-end gap-1.5">
                        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b7280]">
                          #{String(idx + 1).padStart(2, '0')}
                        </span>
                        {client.featured_videos_count > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#b8ff3b] px-2.5 py-0.5 text-[10px] font-semibold text-[#0a0b0d]">
                            <Film className="h-3 w-3" />
                            <span>{client.featured_videos_count} Featured</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Preview Thumbnail Strip when available */}
                    {client.cover_image_url &&
                      client.cover_image_url !== client.logo_url && (
                        <div className="mt-5 aspect-[16/9] overflow-hidden rounded-2xl border border-black/[0.05] bg-[#f3f4f6]">
                          <ResponsiveImage
                            src={client.cover_image_url}
                            alt={`${client.name} creative preview`}
                            targetWidth={700}
                            quality={82}
                            sizes="(max-width: 640px) 100vw, 380px"
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          />
                        </div>
                      )}

                    {/* Client Name, Industry & Short Description */}
                    <div className="mt-5">
                      {client.industry && (
                        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#00a854]">
                          {client.industry}
                        </p>
                      )}
                      <h2 className="mt-1 text-xl font-semibold tracking-tight text-[#0a0b0d] transition-colors group-hover:text-[#00a854]">
                        {client.name}
                      </h2>
                      {client.short_description && (
                        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#6b7280]">
                          {client.short_description}
                        </p>
                      )}
                    </div>

                    {/* Work Categories */}
                    {client.resolved_categories.length > 0 && (
                      <div className="mt-4 flex flex-wrap gap-1.5">
                        {client.resolved_categories.slice(0, 4).map((cat) => (
                          <span
                            key={cat}
                            className="rounded-full bg-[#f3f4f6] px-2.5 py-1 text-[11px] font-medium text-[#52525b]"
                          >
                            {cat}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Footer CTA: View Works */}
                  <div className="mt-6 flex items-center justify-between border-t border-black/[0.06] pt-4">
                    <span className="font-mono text-[11px] text-[#6b7280]">
                      {totalWorks > 0
                        ? `${totalWorks} published work${totalWorks === 1 ? '' : 's'}`
                        : 'Portfolio active'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0a0b0d] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors group-hover:bg-[#00d26a] group-hover:text-[#0a0b0d]">
                      <span>View Works</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </Link>
              )
            })}
          </section>
        ) : (
          <div className="mt-14 rounded-[28px] border border-dashed border-black/15 bg-white p-14 text-center">
            <p className="text-base font-semibold text-[#0a0b0d]">
              {configured
                ? 'No client records found in Supabase yet.'
                : 'Supabase is not connected yet.'}
            </p>
            <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#6b7280]">
              {configured
                ? 'Run migration 0008_clients_and_featured_metrics.sql in Supabase SQL Editor or manage clients inside /admin/clients.'
                : 'Connect Supabase in .env.local or Vercel to display the Betroverse client roster.'}
            </p>
            <Link
              href="/admin/clients"
              className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-[#0a0b0d] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#00d26a] hover:text-[#0a0b0d]"
            >
              <span>Manage Clients in Admin</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        {/* Featured / Viral Works Showcase (Strictly scoped inside /clients showcase) */}
        {featuredVideos.length > 0 && (
          <section
            id="featured-viral-works"
            className="mt-20 overflow-hidden rounded-[32px] bg-[#0a0b0d] p-7 text-white sm:p-12"
          >
            <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-8 sm:flex-row sm:items-end">
              <div>
                <p className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#b8ff3b]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
                  Featured &amp; High-Performing Works
                </p>
                <h2 className="mt-2.5 text-3xl font-semibold tracking-tight sm:text-4xl">
                  Verified campaign highlights.
                </h2>
              </div>
              <p className="max-w-sm text-xs leading-relaxed text-neutral-400">
                Selected client reels and promotional videos curated by our
                studio with verified performance metrics.
              </p>
            </div>

            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featuredVideos.map((video) => (
                <FeaturedVideoCard key={video.id} video={video} dark />
              ))}
            </div>
          </section>
        )}
      </main>

      <SiteFooter siteSettings={siteSettings} />
    </div>
  )
}

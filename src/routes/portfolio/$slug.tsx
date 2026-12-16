import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowLeft, ArrowUpRight, Calendar, Layers, User } from 'lucide-react'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { ResponsiveImage } from '@/components/portfolio/ResponsiveImage'
import { VideoEmbedPlayer } from '@/components/portfolio/VideoEmbedPlayer'
import {
  buildCreativeWorkJsonLd,
  buildPageHead,
  getSiteBaseUrl,
  truncateSeoDescription,
} from '@/lib/seo/metadata'
import { fetchProjectDetailData } from '@/lib/server/public.functions'

export const Route = createFileRoute('/portfolio/$slug')({
  validateSearch: (search: Record<string, unknown>): { preview?: boolean } => ({
    preview:
      search.preview === true ||
      search.preview === 'true' ||
      search.preview === '1'
        ? true
        : undefined,
  }),
  loaderDeps: ({ search }) => ({ preview: Boolean(search.preview) }),
  loader: ({ params, deps }) =>
    fetchProjectDetailData({ data: { slug: params.slug, preview: deps.preview } }),
  head: ({ loaderData, params }) => {
    const project = loaderData?.project
    const settings = loaderData?.siteSettings
    const brand = settings?.brand_name ?? 'Betroverse'

    if (!project) {
      return buildPageHead({
        title: `Project Not Found — ${brand}`,
        description: `Case study unavailable on ${brand}.`,
        path: `/portfolio/${params.slug}`,
        siteName: brand,
        noindex: true,
      })
    }

    const ogImage =
      project.og_image_url ??
      project.thumbnail_url ??
      project.media.find((m) => m.media_type === 'image')?.media_url ??
      project.media.find((m) => m.thumbnail_url)?.thumbnail_url ??
      null

    const seoTitle = project.seo_title || `${project.title} — ${brand}`
    const seoDescription = truncateSeoDescription(
      project.seo_description || project.description,
      `${project.title} creative case study by ${brand}.`,
    )
    const baseUrl = getSiteBaseUrl()

    return buildPageHead({
      title: seoTitle,
      description: seoDescription,
      path: `/portfolio/${project.slug}`,
      siteName: brand,
      imageUrl: ogImage,
      ogType: 'article',
      noindex: Boolean(loaderData?.isAdminPreview && project.status !== 'published'),
      jsonLd: settings
        ? buildCreativeWorkJsonLd(project, settings, baseUrl, ogImage)
        : undefined,
    })
  },
  component: ProjectDetailPage,
})

function ProjectDetailPage() {
  const { siteSettings, isAdminPreview, project, relatedProjects } =
    Route.useLoaderData()

  if (!project) {
    return (
      <div className="min-h-screen bg-[#fafafb] text-[#0a0b0d]">
        <SiteHeader brandName={siteSettings.brand_name} />
        <main className="mx-auto max-w-xl px-5 py-28 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#6b7280]">
            404 &mdash; Case Not Found
          </p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight">
            Project unavailable
          </h1>
          <p className="mt-3 text-sm text-[#6b7280]">
            This project may be unpublished, moved, or awaiting database setup.
          </p>
          <Link
            to="/portfolio"
            className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#0a0b0d] px-6 py-3 text-xs font-semibold text-white hover:bg-[#00d26a] hover:text-[#0a0b0d]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Portfolio</span>
          </Link>
        </main>
        <SiteFooter siteSettings={siteSettings} />
      </div>
    )
  }

  const imageMedia = project.media.filter((m) => m.media_type === 'image')
  const videoMedia = project.media.filter((m) => m.media_type === 'video')
  const heroCover =
    project.thumbnail_url ??
    imageMedia[0]?.media_url ??
    videoMedia[0]?.thumbnail_url ??
    null

  return (
    <div className="min-h-screen bg-[#fafafb] text-[#0a0b0d]">
      {isAdminPreview && project.status !== 'published' && (
        <div className="border-b border-amber-500/30 bg-amber-500/15 px-4 py-2 text-center text-xs font-medium text-[#0a0b0d]">
          Admin Draft Preview &mdash; Status: <strong className="uppercase">{project.status}</strong> (not visible to public visitors).{' '}
          <Link
            to="/admin/projects/$id"
            params={{ id: project.id }}
            className="ml-2 underline hover:text-[#00a854]"
          >
            Return to Editor
          </Link>
        </div>
      )}
      <SiteHeader brandName={siteSettings.brand_name} />

      <main id="main-content" className="mx-auto max-w-[1320px] px-5 pb-24 pt-10 sm:px-8 sm:pt-14">
        {/* Back Breadcrumb */}
        <Link
          to="/portfolio"
          className="inline-flex items-center gap-2 rounded-full border border-black/10 bg-white px-4 py-1.5 text-xs font-medium text-[#0a0b0d] transition-colors hover:border-black/25"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>All Works</span>
        </Link>

        {/* Project Header */}
        <header className="mt-8 grid gap-8 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-8">
            <div className="flex flex-wrap items-center gap-2">
              {project.category && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#0a0b0d] px-3.5 py-1 text-[11px] font-medium text-[#b8ff3b]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
                  {project.category.name}
                </span>
              )}
              {project.project_type && (
                <span className="rounded-full border border-black/10 bg-white px-3.5 py-1 text-[11px] font-medium text-[#6b7280]">
                  {project.project_type}
                </span>
              )}
            </div>

            <h1 className="mt-5 text-4xl font-semibold tracking-[-0.035em] text-[#0a0b0d] sm:text-6xl">
              {project.title}
            </h1>
          </div>

          {project.description && (
            <p className="text-sm leading-relaxed text-[#6b7280] lg:col-span-4">
              {project.description}
            </p>
          )}
        </header>

        {/* Project Cover (LCP Image) */}
        {heroCover && (
          <div className="mt-10 overflow-hidden rounded-[28px] border border-black/[0.06] bg-[#0a0b0d] shadow-[0_24px_60px_-24px_rgba(10,11,13,0.28)]">
            <ResponsiveImage
              src={heroCover}
              alt={imageMedia[0]?.alt_text ?? `${project.title} hero cover`}
              width={imageMedia[0]?.width}
              height={imageMedia[0]?.height}
              targetWidth={1600}
              quality={86}
              priority
              sizes="(max-width: 1320px) 100vw, 1320px"
              className="max-h-[680px] w-full object-cover"
            />
          </div>
        )}

        {/* Project Information Bar */}
        <section className="mt-10 grid gap-4 rounded-[24px] border border-black/[0.06] bg-white p-6 sm:grid-cols-3 sm:p-8">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-[#f3f4f6] text-[#0a0b0d]">
              <User className="h-4 w-4" />
            </span>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b7280]">
                Client
              </p>
              <p className="mt-1 text-sm font-semibold text-[#0a0b0d]">
                {project.client_name || 'Betroverse Partner'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-[#f3f4f6] text-[#0a0b0d]">
              <Layers className="h-4 w-4" />
            </span>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b7280]">
                Discipline
              </p>
              <p className="mt-1 text-sm font-semibold text-[#0a0b0d]">
                {project.category?.name ?? project.project_type ?? 'Creative Direction'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-[#f3f4f6] text-[#0a0b0d]">
              <Calendar className="h-4 w-4" />
            </span>
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#6b7280]">
                Published
              </p>
              <p className="mt-1 text-sm font-semibold text-[#0a0b0d]">
                {new Date(project.created_at).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'short',
                })}
              </p>
            </div>
          </div>
        </section>

        {/* Media Gallery (Images + External Video Embeds in saved display_order) */}
        {project.media.length > 0 && (
          <section className="mt-14 space-y-8">
            <div className="flex items-end justify-between">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#6b7280]">
                  Project Deliverables
                </p>
                <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-[#0a0b0d]">
                  Visual &amp; Motion Showcase
                </h2>
              </div>
              <span className="font-mono text-xs text-[#6b7280]">
                {project.media.length} item{project.media.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              {project.media.map((item) => {
                if (item.media_type === 'video') {
                  return <VideoEmbedPlayer key={item.id} media={item} />
                }

                return (
                  <figure
                    key={item.id}
                    className="overflow-hidden rounded-[22px] border border-black/[0.06] bg-white shadow-xs"
                  >
                    <ResponsiveImage
                      src={item.media_url}
                      alt={item.alt_text ?? `${project.title} deliverable`}
                      width={item.width}
                      height={item.height}
                      targetWidth={1200}
                      quality={85}
                      sizes="(max-width: 768px) 100vw, 50vw"
                      className="w-full object-cover"
                    />
                    {item.caption && (
                      <figcaption className="border-t border-black/[0.05] px-4 py-3 text-xs text-[#6b7280]">
                        {item.caption}
                      </figcaption>
                    )}
                  </figure>
                )
              })}
            </div>
          </section>
        )}

        {/* Related Projects */}
        {relatedProjects.length > 0 && (
          <section className="mt-20 border-t border-black/[0.06] pt-14">
            <div className="flex items-end justify-between">
              <h2 className="text-2xl font-semibold tracking-tight text-[#0a0b0d] sm:text-3xl">
                Related Works
              </h2>
              <Link
                to="/portfolio"
                className="text-xs font-semibold text-[#0a0b0d] hover:text-[#00a854]"
              >
                View All &rarr;
              </Link>
            </div>

            <div className="mt-8 grid gap-6 sm:grid-cols-3">
              {relatedProjects.map((rel) => {
                const relCover =
                  rel.thumbnail_url ??
                  rel.media.find((m) => m.media_type === 'image')?.media_url ??
                  null
                return (
                  <Link
                    key={rel.id}
                    to="/portfolio/$slug"
                    params={{ slug: rel.slug }}
                    className="group block"
                  >
                    <div className="aspect-[4/5] overflow-hidden rounded-[22px] border border-black/[0.06] bg-[#f3f4f6]">
                      {relCover ? (
                        <ResponsiveImage
                          src={relCover}
                          alt={rel.title}
                          targetWidth={640}
                          quality={80}
                          sizes="(max-width: 640px) 100vw, 33vw"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center bg-[#0a0b0d] p-6 text-center text-sm font-semibold text-white">
                          {rel.title}
                        </div>
                      )}
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-[#0a0b0d] group-hover:text-[#00a854]">
                        {rel.title}
                      </p>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-[#6b7280]" />
                    </div>
                  </Link>
                )
              })}
            </div>
          </section>
        )}
      </main>

      <SiteFooter siteSettings={siteSettings} />
    </div>
  )
}

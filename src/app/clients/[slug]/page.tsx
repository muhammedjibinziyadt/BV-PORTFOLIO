import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { ClientPortfolioClient } from '@/components/clients/ClientPortfolioClient'
import { buildNextMetadata, truncateSeoDescription } from '@/lib/seo/metadata'
import { fetchClientPortfolioData } from '@/lib/server/public.functions'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const data = await fetchClientPortfolioData({ slug })
  const brand = data.siteSettings?.brand_name ?? 'Betroverse'

  if (!data.client) {
    return buildNextMetadata({
      title: `Client Not Found — ${brand}`,
      description: `Client portfolio unavailable on ${brand}.`,
      path: `/clients/${slug}`,
      siteName: brand,
      noindex: true,
    })
  }

  return buildNextMetadata({
    title: `${data.client.name} — Client Portfolio | ${brand}`,
    description: truncateSeoDescription(
      data.client.short_description,
      `Explore posters, branding, campaigns, and video reels created for ${data.client.name} by ${brand}.`,
    ),
    path: `/clients/${data.client.slug}`,
    siteName: brand,
    imageUrl: data.client.logo_url ?? null,
  })
}

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const data = await fetchClientPortfolioData({ slug })

  if (!data.client) {
    notFound()
  }

  return <ClientPortfolioClient data={data} />
}

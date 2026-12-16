import type { Metadata } from 'next'
import type { ProjectWithRelations, SiteSettings } from '@/types/database'

export function getSiteBaseUrl(requestUrl?: string): string {
  const configured =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.VITE_SITE_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined)

  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim().replace(/\/+$/, '')
  }

  if (requestUrl) {
    try {
      return new URL(requestUrl).origin
    } catch {
      // Fallback below
    }
  }

  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin
  }

  return 'http://localhost:3000'
}

export function truncateSeoDescription(
  text: string | null | undefined,
  fallback: string,
  maxLength = 160,
): string {
  const raw = (text ?? '').replace(/\s+/g, ' ').trim()
  if (!raw) return fallback
  if (raw.length <= maxLength) return raw
  return `${raw.slice(0, maxLength - 3).trimEnd()}...`
}

export interface PageSeoInput {
  title: string
  description: string
  path: string
  siteName?: string
  imageUrl?: string | null
  ogType?: 'website' | 'article'
  noindex?: boolean
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>
}

export function buildPageHead(input: PageSeoInput) {
  const baseUrl = getSiteBaseUrl()
  const normalizedPath = input.path.startsWith('/') ? input.path : `/${input.path}`
  const canonicalUrl = `${baseUrl}${normalizedPath === '/' ? '' : normalizedPath}`

  const meta: Array<Record<string, string>> = [
    { title: input.title },
    { name: 'description', content: input.description },
    {
      name: 'robots',
      content: input.noindex ? 'noindex, nofollow' : 'index, follow',
    },
    { property: 'og:type', content: input.ogType ?? 'website' },
    { property: 'og:title', content: input.title },
    { property: 'og:description', content: input.description },
    { property: 'og:url', content: canonicalUrl },
    { property: 'og:site_name', content: input.siteName ?? 'Betroverse' },
    {
      name: 'twitter:card',
      content: input.imageUrl ? 'summary_large_image' : 'summary',
    },
    { name: 'twitter:title', content: input.title },
    { name: 'twitter:description', content: input.description },
  ]

  if (input.imageUrl) {
    meta.push({ property: 'og:image', content: input.imageUrl })
    meta.push({ name: 'twitter:image', content: input.imageUrl })
  }

  const links = [{ rel: 'canonical', href: canonicalUrl }]

  const scripts = input.jsonLd
    ? [
        {
          type: 'application/ld+json',
          children: JSON.stringify(input.jsonLd).replace(/</g, '\\u003c'),
        },
      ]
    : undefined

  return {
    meta,
    links,
    ...(scripts ? { scripts } : {}),
  }
}

export function buildNextMetadata(input: PageSeoInput): Metadata {
  const baseUrl = getSiteBaseUrl()
  const normalizedPath = input.path.startsWith('/') ? input.path : `/${input.path}`
  const canonicalUrl = `${baseUrl}${normalizedPath === '/' ? '' : normalizedPath}`

  return {
    title: input.title,
    description: input.description,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: input.noindex
      ? { index: false, follow: false }
      : { index: true, follow: true },
    openGraph: {
      type: input.ogType ?? 'website',
      title: input.title,
      description: input.description,
      url: canonicalUrl,
      siteName: input.siteName ?? 'Betroverse',
      ...(input.imageUrl ? { images: [{ url: input.imageUrl }] } : {}),
    },
    twitter: {
      card: input.imageUrl ? 'summary_large_image' : 'summary',
      title: input.title,
      description: input.description,
      ...(input.imageUrl ? { images: [input.imageUrl] } : {}),
    },
  }
}

export function buildOrganizationJsonLd(
  siteSettings: SiteSettings,
  baseUrl: string,
): Record<string, unknown>[] {
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: siteSettings.brand_name,
      url: baseUrl,
      description: siteSettings.agency_description,
      email: siteSettings.contact_email,
      sameAs: siteSettings.social_links.map((s) => s.url),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: siteSettings.site_title,
      url: baseUrl,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${baseUrl}/portfolio?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
  ]
}

export function buildCollectionJsonLd(
  siteSettings: SiteSettings,
  baseUrl: string,
  projects: ProjectWithRelations[],
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `Portfolio — ${siteSettings.brand_name}`,
    url: `${baseUrl}/portfolio`,
    description: siteSettings.hero_description,
    mainEntity: {
      '@type': 'ItemList',
      itemListElement: projects.slice(0, 12).map((project, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url: `${baseUrl}/portfolio/${project.slug}`,
        name: project.title,
      })),
    },
  }
}

export function buildCreativeWorkJsonLd(
  project: ProjectWithRelations,
  siteSettings: SiteSettings,
  baseUrl: string,
  imageUrl: string | null,
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: project.seo_title || project.title,
    headline: project.title,
    description: truncateSeoDescription(
      project.seo_description || project.description,
      `${project.title} case study by ${siteSettings.brand_name}.`,
    ),
    url: `${baseUrl}/portfolio/${project.slug}`,
    datePublished: project.created_at,
    dateModified: project.updated_at,
    creator: {
      '@type': 'Organization',
      name: siteSettings.brand_name,
    },
    ...(project.category ? { genre: project.category.name } : {}),
    ...(imageUrl ? { image: imageUrl } : {}),
  }
}

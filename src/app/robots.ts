import type { MetadataRoute } from 'next'
import { getSiteBaseUrl } from '@/lib/seo/metadata'

export const dynamic = 'force-dynamic'

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteBaseUrl()
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/portfolio', '/portfolio/*'],
        disallow: ['/admin', '/admin/*'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  }
}

import { createFileRoute } from '@tanstack/react-router'
import { getSiteBaseUrl } from '@/lib/seo/metadata'

export const Route = createFileRoute('/robots.txt')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const baseUrl = getSiteBaseUrl(request.url)
        const body = [
          'User-agent: *',
          'Allow: /',
          'Allow: /portfolio',
          'Allow: /portfolio/*',
          'Disallow: /admin',
          'Disallow: /admin/*',
          '',
          `Sitemap: ${baseUrl}/sitemap.xml`,
        ].join('\n')

        return new Response(body, {
          status: 200,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'public, max-age=300, s-maxage=3600',
          },
        })
      },
    },
  },
})

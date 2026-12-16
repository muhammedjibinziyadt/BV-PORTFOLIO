import { createFileRoute } from '@tanstack/react-router'
import { getSiteBaseUrl } from '@/lib/seo/metadata'
import { listActiveCategories, listPublishedProjects } from '@/lib/services'
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase'

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const baseUrl = getSiteBaseUrl(request.url)
        const entries: Array<{
          loc: string
          lastmod?: string
          changefreq: string
          priority: string
        }> = [
          {
            loc: `${baseUrl}/`,
            changefreq: 'weekly',
            priority: '1.0',
          },
          {
            loc: `${baseUrl}/portfolio`,
            changefreq: 'daily',
            priority: '0.9',
          },
        ]

        if (isSupabaseConfigured()) {
          try {
            const supabase = createSupabaseServerClient()
            const [projects, categories] = await Promise.all([
              listPublishedProjects(supabase, {
                sort: 'latest',
                limit: 100,
                offset: 0,
              }),
              listActiveCategories(supabase),
            ])

            for (const cat of categories) {
              entries.push({
                loc: `${baseUrl}/portfolio?category=${encodeURIComponent(cat.slug)}`,
                lastmod: cat.created_at,
                changefreq: 'weekly',
                priority: '0.7',
              })
            }

            for (const project of projects) {
              entries.push({
                loc: `${baseUrl}/portfolio/${encodeURIComponent(project.slug)}`,
                lastmod: project.updated_at || project.created_at,
                changefreq: 'weekly',
                priority: project.featured ? '0.9' : '0.8',
              })
            }
          } catch {
            // Serve static fallback URLs if Supabase query is unavailable
          }
        }

        const xmlUrls = entries
          .map((entry) => {
            const lastmodTag = entry.lastmod
              ? `\n    <lastmod>${escapeXml(new Date(entry.lastmod).toISOString())}</lastmod>`
              : ''
            return [
              '  <url>',
              `    <loc>${escapeXml(entry.loc)}</loc>${lastmodTag}`,
              `    <changefreq>${entry.changefreq}</changefreq>`,
              `    <priority>${entry.priority}</priority>`,
              '  </url>',
            ].join('\n')
          })
          .join('\n')

        const xml = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          xmlUrls,
          '</urlset>',
        ].join('\n')

        return new Response(xml, {
          status: 200,
          headers: {
            'Content-Type': 'application/xml; charset=utf-8',
            'Cache-Control': 'public, max-age=300, s-maxage=3600',
          },
        })
      },
    },
  },
})

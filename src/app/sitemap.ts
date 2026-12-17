import type { MetadataRoute } from 'next'
import { getSiteBaseUrl } from '@/lib/seo/metadata'
import {
  listActiveCategories,
  listPublicClientsWithStats,
  listPublishedProjects,
} from '@/lib/services'
import { createSupabaseServerClient, isSupabaseConfigured } from '@/lib/supabase'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteBaseUrl()
  const entries: MetadataRoute.Sitemap = [
    {
      url: `${baseUrl}/`,
      changeFrequency: 'weekly',
      priority: 1.0,
    },
    {
      url: `${baseUrl}/portfolio`,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${baseUrl}/clients`,
      changeFrequency: 'weekly',
      priority: 0.9,
    },
  ]

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createSupabaseServerClient()
      const [projects, categories, clients] = await Promise.all([
        listPublishedProjects(supabase, {
          sort: 'latest',
          limit: 100,
          offset: 0,
        }),
        listActiveCategories(supabase),
        listPublicClientsWithStats(supabase),
      ])

      for (const client of clients) {
        entries.push({
          url: `${baseUrl}/clients/${encodeURIComponent(client.slug)}`,
          lastModified: new Date(client.updated_at || client.created_at),
          changeFrequency: 'weekly',
          priority: 0.8,
        })
      }

      for (const cat of categories) {
        entries.push({
          url: `${baseUrl}/portfolio?category=${encodeURIComponent(cat.slug)}`,
          lastModified: cat.created_at ? new Date(cat.created_at) : undefined,
          changeFrequency: 'weekly',
          priority: 0.7,
        })
      }

      for (const project of projects) {
        entries.push({
          url: `${baseUrl}/portfolio/${encodeURIComponent(project.slug)}`,
          lastModified: new Date(project.updated_at || project.created_at),
          changeFrequency: 'weekly',
          priority: project.featured ? 0.9 : 0.8,
        })
      }
    } catch {
      // Serve static fallback URLs if Supabase query is unavailable
    }
  }

  return entries
}

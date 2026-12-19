import type { SiteSettings, SocialLinkItem } from '@/types/database'
import {
  updateSiteSettingsSchema,
  type UpdateSiteSettingsInput,
} from '@/lib/schemas/settings'
import { DEFAULT_SITE_SETTINGS } from '@/lib/constants/siteSettings'
import { getMongoDb } from '@/lib/mongodb'
import { requireAdmin } from './auth.service'
import { mapMongoError, ServiceError } from './errors'

export { DEFAULT_SITE_SETTINGS }

function normalizeSettingsRow(row: SiteSettings | null): SiteSettings {
  if (!row) return DEFAULT_SITE_SETTINGS

  const socialLinks: SocialLinkItem[] = Array.isArray(row.social_links)
    ? (row.social_links as unknown[]).reduce<SocialLinkItem[]>((acc, item) => {
        if (typeof item === 'object' && item !== null && !Array.isArray(item)) {
          const obj = item as Record<string, unknown>
          if (typeof obj.label === 'string' && typeof obj.url === 'string') {
            acc.push({ label: obj.label, url: obj.url })
          }
        }
        return acc
      }, [])
    : DEFAULT_SITE_SETTINGS.social_links

  const marqueeItems: string[] = Array.isArray(row.marquee_items)
    ? row.marquee_items.filter((item): item is string => typeof item === 'string')
    : DEFAULT_SITE_SETTINGS.marquee_items

  return {
    ...row,
    hero_max_active_videos: row.hero_max_active_videos ?? 5,
    hero_video_max_size_mb: row.hero_video_max_size_mb ?? 25,
    social_links: socialLinks,
    marquee_items:
      marqueeItems.length > 0 ? marqueeItems : DEFAULT_SITE_SETTINGS.marquee_items,
  }
}

export async function getSiteSettings(): Promise<SiteSettings> {
  try {
    const db = await getMongoDb()
    const data = await db
      .collection<SiteSettings>('site_settings')
      .findOne({ id: 'default' }, { projection: { _id: 0 } })
    return normalizeSettingsRow(data)
  } catch {
    return DEFAULT_SITE_SETTINGS
  }
}

export async function updateSiteSettings(
  input: UpdateSiteSettingsInput,
): Promise<SiteSettings> {
  await requireAdmin()

  const parsed = updateSiteSettingsSchema.safeParse(input)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid website settings payload.',
      parsed.error.issues,
    )
  }

  const d = parsed.data
  const now = new Date().toISOString()

  try {
    const db = await getMongoDb()
    const updated = await db
      .collection<SiteSettings>('site_settings')
      .findOneAndUpdate(
        { id: 'default' },
        {
          $set: {
            id: 'default',
            site_title: d.site_title,
            brand_name: d.brand_name,
            tagline: d.tagline,
            hero_badge: d.hero_badge,
            hero_headline_primary: d.hero_headline_primary,
            hero_headline_secondary: d.hero_headline_secondary,
            hero_description: d.hero_description,
            agency_intro_heading: d.agency_intro_heading,
            agency_description: d.agency_description,
            contact_heading: d.contact_heading,
            contact_description: d.contact_description,
            contact_email: d.contact_email,
            contact_phone: d.contact_phone ?? null,
            contact_location: d.contact_location ?? null,
            social_links: d.social_links,
            marquee_items: d.marquee_items,
            updated_at: now,
          },
          $setOnInsert: {
            hero_max_active_videos: 5,
            hero_video_max_size_mb: 25,
          },
        },
        { upsert: true, returnDocument: 'after', projection: { _id: 0 } },
      )

    return normalizeSettingsRow(updated)
  } catch (err) {
    throw mapMongoError(err, 'Failed to save website settings')
  }
}

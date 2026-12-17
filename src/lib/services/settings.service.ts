import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  Database,
  Json,
  SiteSettings,
  SiteSettingsRow,
  SocialLinkItem,
} from '@/types/database'
import {
  updateSiteSettingsSchema,
  type UpdateSiteSettingsInput,
} from '@/lib/schemas/settings'
import { requireAdmin } from './auth.service'
import { mapSupabaseError, ServiceError } from './errors'

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  id: 'default',
  site_title: 'BETROVERSE — Creative & Digital Agency Showcase',
  brand_name: 'Betroverse',
  tagline: 'Your vision, our craft.',
  hero_badge: 'BETROVERSE — AGENCY SHOWCASE',
  hero_headline_primary: 'A creative studio for',
  hero_headline_secondary: 'bold digital craft.',
  hero_description:
    'Betroverse partners with ambitious brands to build unmistakable identities, campaigns, and interactive web experiences.',
  agency_intro_heading: 'Built for brands that refuse to blend in.',
  agency_description:
    'Betroverse combines strategic rigor with expressive craft—uniting identity design, social-first video storytelling, and modern web engineering into cohesive flagship launches.',
  contact_heading: 'Have a vision ready to launch?',
  contact_description:
    'Tell us about your brand, campaign timeline, and creative goals.',
  contact_email: 'hello@betroverse.com',
  contact_phone: null,
  contact_location: null,
  social_links: [{ label: 'Instagram', url: 'https://www.instagram.com/' }],
  marquee_items: [
    'Brand Architecture',
    'Creative Direction',
    'Motion & Reels',
    'Digital Experiences',
  ],
  hero_max_active_videos: 5,
  hero_video_max_size_mb: 25,
  updated_at: new Date(0).toISOString(),
}

function normalizeSettingsRow(row: SiteSettingsRow | null): SiteSettings {
  if (!row) return DEFAULT_SITE_SETTINGS

  const socialLinks: SocialLinkItem[] = Array.isArray(row.social_links)
    ? row.social_links.reduce<SocialLinkItem[]>((acc, item) => {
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

export async function getSiteSettings(
  supabase: SupabaseClient<Database>,
): Promise<SiteSettings> {
  const { data, error } = await supabase
    .from('site_settings')
    .select('*')
    .eq('id', 'default')
    .maybeSingle()

  if (error) {
    // Gracefully fall back if migration 0003 hasn't been applied yet
    return DEFAULT_SITE_SETTINGS
  }

  return normalizeSettingsRow(data)
}

export async function updateSiteSettings(
  supabase: SupabaseClient<Database>,
  input: UpdateSiteSettingsInput,
): Promise<SiteSettings> {
  await requireAdmin(supabase)

  const parsed = updateSiteSettingsSchema.safeParse(input)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid website settings payload.',
      parsed.error.issues,
    )
  }

  const d = parsed.data
  const { data, error } = await supabase
    .from('site_settings')
    .upsert({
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
      social_links: d.social_links as unknown as Json,
      marquee_items: d.marquee_items as unknown as Json,
    })
    .select('*')
    .single()

  if (error) {
    throw mapSupabaseError(error, 'Failed to save website settings')
  }

  return normalizeSettingsRow(data)
}

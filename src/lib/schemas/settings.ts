import { z } from 'zod'
import { safeHttpUrlSchema } from './url'

export const socialLinkSchema = z.object({
  label: z.string().trim().min(1, 'Social label is required').max(40),
  url: safeHttpUrlSchema,
})

export const updateSiteSettingsSchema = z.object({
  site_title: z.string().trim().min(2, 'Website title is required').max(140),
  brand_name: z.string().trim().min(1, 'Brand name is required').max(60),
  tagline: z.string().trim().min(2, 'Tagline is required').max(160),
  hero_badge: z.string().trim().min(1, 'Hero badge is required').max(80),
  hero_headline_primary: z
    .string()
    .trim()
    .min(2, 'Primary hero headline is required')
    .max(120),
  hero_headline_secondary: z
    .string()
    .trim()
    .min(2, 'Secondary hero headline is required')
    .max(120),
  hero_description: z
    .string()
    .trim()
    .min(10, 'Hero description is required')
    .max(500),
  agency_intro_heading: z
    .string()
    .trim()
    .min(2, 'Agency intro heading is required')
    .max(160),
  agency_description: z
    .string()
    .trim()
    .min(10, 'Agency description is required')
    .max(1000),
  contact_heading: z
    .string()
    .trim()
    .min(2, 'Contact heading is required')
    .max(140),
  contact_description: z
    .string()
    .trim()
    .min(5, 'Contact description is required')
    .max(400),
  contact_email: z.string().trim().email('Valid contact email is required'),
  contact_phone: z.string().trim().max(40).nullable().optional(),
  contact_location: z.string().trim().max(120).nullable().optional(),
  social_links: z.array(socialLinkSchema).max(12),
  marquee_items: z
    .array(z.string().trim().min(1).max(60))
    .min(1, 'Add at least one marquee item')
    .max(12),
})

export type UpdateSiteSettingsInput = z.input<typeof updateSiteSettingsSchema>

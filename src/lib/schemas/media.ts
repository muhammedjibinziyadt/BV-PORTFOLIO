import { z } from 'zod'
import { safeHttpUrlSchema } from './url'

export const embedProviderSchema = z.enum([
  'instagram_reel',
  'instagram_post',
  'youtube',
  'youtube_short',
  'vimeo',
])

export const mediaRoleSchema = z.enum([
  'poster',
  'branding',
  'gallery',
  'thumbnail',
])

export const mediaPublishStatusSchema = z.enum(['draft', 'published'])

export const nonNegativeMetricSchema = z
  .number()
  .int()
  .min(0, 'Metric cannot be negative')
  .max(9_000_000_000)
  .nullable()
  .optional()

export const isoDateStringSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD date format')
  .nullable()
  .optional()

export const createImageMediaSchema = z.object({
  project_id: z.string().uuid('Invalid project ID'),
  client_id: z.string().uuid('Invalid client ID').nullable().optional(),
  media_role: mediaRoleSchema.default('gallery'),
  media_url: safeHttpUrlSchema,
  thumbnail_url: safeHttpUrlSchema.nullable().optional(),
  title: z.string().trim().max(180).nullable().optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  category_id: z.string().uuid('Invalid category ID').nullable().optional(),
  show_in_portfolio: z.boolean().default(true),
  show_in_client_showcase: z.boolean().default(true),
  status: mediaPublishStatusSchema.default('published'),
  storage_path: z.string().trim().min(1).nullable().optional(),
  mime_type: z
    .string()
    .trim()
    .regex(/^image\/[a-zA-Z0-9.+-]+$/, 'Only image MIME types are allowed')
    .nullable()
    .optional(),
  file_size: z.number().int().nonnegative().nullable().optional(),
  width: z.number().int().positive().nullable().optional(),
  height: z.number().int().positive().nullable().optional(),
  alt_text: z.string().trim().max(300).nullable().optional(),
  caption: z.string().trim().max(1000).nullable().optional(),
  display_order: z.number().int().min(0).default(0),
  metadata: z.record(z.string(), z.unknown()).optional(),
})

export const createVideoMediaSchema = z.object({
  project_id: z.string().uuid('Invalid project ID'),
  client_id: z.string().uuid('Invalid client ID').nullable().optional(),
  media_role: mediaRoleSchema.default('gallery'),
  media_url: safeHttpUrlSchema,
  thumbnail_url: safeHttpUrlSchema.nullable().optional(),
  embed_provider: embedProviderSchema.optional(),
  title: z.string().trim().max(180).nullable().optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  category_id: z.string().uuid('Invalid category ID').nullable().optional(),
  show_in_portfolio: z.boolean().default(true),
  show_in_client_showcase: z.boolean().default(true),
  show_in_featured_works: z.boolean().optional(),
  featured: z.boolean().default(false),
  status: mediaPublishStatusSchema.default('published'),
  verified_views: nonNegativeMetricSchema,
  verified_likes: nonNegativeMetricSchema,
  verified_comments: nonNegativeMetricSchema,
  followers_gained: nonNegativeMetricSchema,
  metrics_measured_at: isoDateStringSchema,
  metrics_verified_by: z.string().trim().max(120).nullable().optional(),
  caption: z.string().trim().max(1000).nullable().optional(),
  alt_text: z.string().trim().max(300).nullable().optional(),
  display_order: z.number().int().min(0).default(0),
  metadata: z.record(z.string(), z.unknown()).optional(),
})

export const updateMediaSchema = z.object({
  project_id: z.string().uuid('Invalid project ID').optional(),
  client_id: z.string().uuid('Invalid client ID').nullable().optional(),
  media_url: safeHttpUrlSchema.optional(),
  media_role: mediaRoleSchema.optional(),
  thumbnail_url: safeHttpUrlSchema.nullable().optional(),
  title: z.string().trim().max(180).nullable().optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  category_id: z.string().uuid('Invalid category ID').nullable().optional(),
  show_in_portfolio: z.boolean().optional(),
  show_in_client_showcase: z.boolean().optional(),
  show_in_featured_works: z.boolean().optional(),
  featured: z.boolean().optional(),
  status: mediaPublishStatusSchema.optional(),
  verified_views: nonNegativeMetricSchema,
  verified_likes: nonNegativeMetricSchema,
  verified_comments: nonNegativeMetricSchema,
  followers_gained: nonNegativeMetricSchema,
  metrics_measured_at: isoDateStringSchema,
  metrics_verified_by: z.string().trim().max(120).nullable().optional(),
  alt_text: z.string().trim().max(300).nullable().optional(),
  caption: z.string().trim().max(1000).nullable().optional(),
  display_order: z.number().int().min(0).optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
})

export type CreateImageMediaInput = z.input<typeof createImageMediaSchema>
export type CreateVideoMediaInput = z.input<typeof createVideoMediaSchema>
export type UpdateMediaInput = z.input<typeof updateMediaSchema>

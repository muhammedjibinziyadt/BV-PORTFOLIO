import { z } from 'zod'
import { safeHttpUrlSchema } from './url'

export const heroVideoSettingsSchema = z.object({
  hero_max_active_videos: z.coerce
    .number()
    .int()
    .min(1, 'Minimum 1 active Hero video required')
    .max(12, 'Maximum 12 active Hero videos allowed'),
  hero_video_max_size_mb: z.coerce
    .number()
    .int()
    .min(5, 'Minimum file limit is 5 MB')
    .max(50, 'Maximum file limit is 50 MB'),
})

export type UpdateHeroVideoSettingsInput = z.infer<typeof heroVideoSettingsSchema>

export const createHeroVideoSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Video title must be at least 2 characters')
    .max(140, 'Video title cannot exceed 140 characters'),
  video_storage_path: z.string().trim().min(1, 'Video storage path is required'),
  video_url: safeHttpUrlSchema,
  thumbnail_storage_path: z.string().trim().nullable().optional(),
  thumbnail_url: safeHttpUrlSchema.nullable().optional(),
  file_size_bytes: z.number().int().nonnegative().nullable().optional(),
  file_hash: z.string().trim().max(128).nullable().optional(),
  mime_type: z.enum(['video/mp4']).default('video/mp4'),
  display_order: z.number().int().min(0).default(0),
  is_active: z.boolean().default(true),
})

export const updateHeroVideoSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Video title must be at least 2 characters')
    .max(140, 'Video title cannot exceed 140 characters')
    .optional(),
  thumbnail_storage_path: z.string().trim().nullable().optional(),
  thumbnail_url: safeHttpUrlSchema.nullable().optional(),
  display_order: z.number().int().min(0).optional(),
  is_active: z.boolean().optional(),
})

export type CreateHeroVideoInput = z.input<typeof createHeroVideoSchema>
export type UpdateHeroVideoInput = z.input<typeof updateHeroVideoSchema>

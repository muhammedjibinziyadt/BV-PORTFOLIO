import { z } from 'zod'

export const slugSchema = z
  .string()
  .trim()
  .min(2, 'Slug must be at least 2 characters')
  .max(120, 'Slug cannot exceed 120 characters')
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'Slug may only contain lowercase letters, numbers, and hyphens',
  )

export const categoryStatusSchema = z.enum(['active', 'inactive'])

export const createCategorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required').max(120),
  slug: slugSchema.optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  display_order: z.number().int().min(0).default(0),
  status: categoryStatusSchema.default('active'),
})

// Defined explicitly without .default() so partial updates never reset omitted fields
export const updateCategorySchema = z.object({
  name: z.string().trim().min(1, 'Category name is required').max(120).optional(),
  slug: slugSchema.optional(),
  description: z.string().trim().max(1000).nullable().optional(),
  display_order: z.number().int().min(0).optional(),
  status: categoryStatusSchema.optional(),
})

export const reorderIdsSchema = z
  .array(z.string().uuid('Invalid UUID in reorder list'))
  .min(1, 'At least one ID is required to reorder')

export type CreateCategoryInput = z.input<typeof createCategorySchema>
export type UpdateCategoryInput = z.input<typeof updateCategorySchema>

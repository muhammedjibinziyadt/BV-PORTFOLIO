import { z } from 'zod'
import { slugSchema } from './category'
import { portfolioMediaFilterSchema } from './project'
import { safeHttpUrlSchema } from './url'

export const clientStatusSchema = z.enum(['active', 'inactive'])

export const createClientSchema = z.object({
  name: z.string().trim().min(1, 'Client name is required').max(140),
  slug: slugSchema.optional(),
  logo_url: safeHttpUrlSchema.nullable().optional(),
  short_description: z.string().trim().max(500).nullable().optional(),
  industry: z.string().trim().max(120).nullable().optional(),
  work_categories: z.array(z.string().trim().min(1).max(60)).max(12).optional(),
  featured: z.boolean().default(false),
  display_order: z.number().int().min(0).default(0),
  status: clientStatusSchema.default('active'),
})

export const updateClientSchema = z.object({
  name: z.string().trim().min(1, 'Client name is required').max(140).optional(),
  slug: slugSchema.optional(),
  logo_url: safeHttpUrlSchema.nullable().optional(),
  short_description: z.string().trim().max(500).nullable().optional(),
  industry: z.string().trim().max(120).nullable().optional(),
  work_categories: z.array(z.string().trim().min(1).max(60)).max(12).optional(),
  featured: z.boolean().optional(),
  display_order: z.number().int().min(0).optional(),
  status: clientStatusSchema.optional(),
})

export const clientWorkFilterSchema = z.object({
  categorySlug: slugSchema.optional(),
  mediaType: portfolioMediaFilterSchema.default('all'),
  featuredOnly: z.boolean().optional(),
  search: z.string().trim().max(120).optional(),
})

export type CreateClientInput = z.input<typeof createClientSchema>
export type UpdateClientInput = z.input<typeof updateClientSchema>
export type ClientWorkFilterInput = z.input<typeof clientWorkFilterSchema>

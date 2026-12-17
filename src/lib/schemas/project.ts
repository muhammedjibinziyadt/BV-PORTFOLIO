import { z } from 'zod'
import { slugSchema } from './category'
import { safeHttpUrlSchema } from './url'

export const PORTFOLIO_PAGE_SIZE = 9

export const projectStatusSchema = z.enum(['draft', 'published', 'archived'])

export const portfolioMediaFilterSchema = z.enum([
  'all',
  'images',
  'videos',
  'instagram_reel',
  'instagram_post',
  'youtube',
  'vimeo',
])

export const portfolioSortSchema = z.enum([
  'custom',
  'latest',
  'oldest',
  'featured',
])

export const createProjectSchema = z.object({
  title: z.string().trim().min(1, 'Project title is required').max(180),
  slug: slugSchema.optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  client_name: z.string().trim().max(180).nullable().optional(),
  client_id: z.string().uuid('Invalid client ID').nullable().optional(),
  category_id: z.string().uuid('Invalid category ID').nullable().optional(),
  project_type: z.string().trim().max(120).nullable().optional(),
  thumbnail_url: safeHttpUrlSchema.nullable().optional(),
  seo_title: z.string().trim().max(120).nullable().optional(),
  seo_description: z.string().trim().max(320).nullable().optional(),
  og_image_url: safeHttpUrlSchema.nullable().optional(),
  show_in_portfolio: z.boolean().default(true),
  show_in_client_showcase: z.boolean().default(true),
  featured: z.boolean().default(false),
  display_order: z.number().int().min(0).default(0),
  status: projectStatusSchema.default('draft'),
})

// Defined explicitly without .default() so partial updates never overwrite status/featured/order
export const updateProjectSchema = z.object({
  title: z.string().trim().min(1, 'Project title is required').max(180).optional(),
  slug: slugSchema.optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  client_name: z.string().trim().max(180).nullable().optional(),
  client_id: z.string().uuid('Invalid client ID').nullable().optional(),
  category_id: z.string().uuid('Invalid category ID').nullable().optional(),
  project_type: z.string().trim().max(120).nullable().optional(),
  thumbnail_url: safeHttpUrlSchema.nullable().optional(),
  seo_title: z.string().trim().max(120).nullable().optional(),
  seo_description: z.string().trim().max(320).nullable().optional(),
  og_image_url: safeHttpUrlSchema.nullable().optional(),
  show_in_portfolio: z.boolean().optional(),
  show_in_client_showcase: z.boolean().optional(),
  featured: z.boolean().optional(),
  display_order: z.number().int().min(0).optional(),
  status: projectStatusSchema.optional(),
})

export const projectFilterSchema = z.object({
  search: z.string().trim().max(120).optional(),
  clientId: z.string().uuid().optional(),
  categoryId: z.string().uuid().optional(),
  categorySlug: slugSchema.optional(),
  projectType: z.string().trim().max(120).optional(),
  mediaType: portfolioMediaFilterSchema.default('all'),
  featured: z.boolean().optional(),
  status: projectStatusSchema.optional(),
  sort: portfolioSortSchema.optional(),
  sortBy: z
    .enum(['display_order', 'created_at', 'updated_at', 'title'])
    .default('display_order'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
  limit: z.number().int().min(1).max(100).default(24),
  offset: z.number().int().min(0).default(0),
})

export type PortfolioMediaFilter = z.infer<typeof portfolioMediaFilterSchema>
export type PortfolioSortOption = z.infer<typeof portfolioSortSchema>
export type CreateProjectInput = z.input<typeof createProjectSchema>
export type UpdateProjectInput = z.input<typeof updateProjectSchema>
export type ProjectFilterInput = z.input<typeof projectFilterSchema>

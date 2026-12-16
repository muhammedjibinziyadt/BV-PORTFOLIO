import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  Category,
  CategoryWithProjectCount,
  Database,
} from '@/types/database'
import {
  createCategorySchema,
  reorderIdsSchema,
  slugSchema,
  updateCategorySchema,
  type CreateCategoryInput,
  type UpdateCategoryInput,
} from '@/lib/schemas/category'
import { uuidSchema } from '@/lib/schemas/url'
import { slugify } from '@/utils/slug'
import { requireAdmin } from './auth.service'
import { mapSupabaseError, ServiceError } from './errors'

export async function listActiveCategories(
  supabase: SupabaseClient<Database>,
): Promise<Category[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('status', 'active')
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) {
    throw mapSupabaseError(error, 'Failed to fetch active categories')
  }

  return data ?? []
}

export async function listAllCategories(
  supabase: SupabaseClient<Database>,
): Promise<Category[]> {
  await requireAdmin(supabase)

  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: true })

  if (error) {
    throw mapSupabaseError(error, 'Failed to fetch categories')
  }

  return data ?? []
}

export async function listAllCategoriesWithCounts(
  supabase: SupabaseClient<Database>,
): Promise<CategoryWithProjectCount[]> {
  await requireAdmin(supabase)

  const [{ data: categories, error: catError }, { data: projects, error: projError }] =
    await Promise.all([
      supabase
        .from('categories')
        .select('*')
        .order('display_order', { ascending: true })
        .order('created_at', { ascending: true }),
      supabase.from('projects').select('id, category_id'),
    ])

  if (catError) {
    throw mapSupabaseError(catError, 'Failed to fetch categories')
  }
  if (projError) {
    throw mapSupabaseError(projError, 'Failed to count category relationships')
  }

  const counts = new Map<string, number>()
  for (const p of projects ?? []) {
    if (p.category_id) {
      counts.set(p.category_id, (counts.get(p.category_id) ?? 0) + 1)
    }
  }

  return (categories ?? []).map((cat) => ({
    ...cat,
    project_count: counts.get(cat.id) ?? 0,
  }))
}

export async function getCategoryBySlug(
  supabase: SupabaseClient<Database>,
  slug: string,
): Promise<Category | null> {
  const parsedSlug = slugSchema.safeParse(slug)
  if (!parsedSlug.success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid category slug.')
  }

  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('slug', parsedSlug.data)
    .eq('status', 'active')
    .maybeSingle()

  if (error) {
    throw mapSupabaseError(error, 'Failed to load category')
  }

  return data
}

export async function createCategory(
  supabase: SupabaseClient<Database>,
  input: CreateCategoryInput,
): Promise<Category> {
  await requireAdmin(supabase)

  const parsed = createCategorySchema.safeParse(input)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid category data.',
      parsed.error.issues,
    )
  }

  const generatedSlug = parsed.data.slug ?? slugify(parsed.data.name)
  const slugCheck = slugSchema.safeParse(generatedSlug)
  if (!slugCheck.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      'Could not derive a valid slug from category name.',
    )
  }

  const { data, error } = await supabase
    .from('categories')
    .insert({
      name: parsed.data.name,
      slug: slugCheck.data,
      description: parsed.data.description ?? null,
      display_order: parsed.data.display_order,
      status: parsed.data.status,
    })
    .select('*')
    .single()

  if (error) {
    throw mapSupabaseError(error, 'Failed to create category')
  }

  return data
}

export async function updateCategory(
  supabase: SupabaseClient<Database>,
  id: string,
  input: UpdateCategoryInput,
): Promise<Category> {
  await requireAdmin(supabase)

  const idCheck = uuidSchema.safeParse(id)
  if (!idCheck.success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid category ID.')
  }

  const parsed = updateCategorySchema.safeParse(input)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid category update payload.',
      parsed.error.issues,
    )
  }

  const { data, error } = await supabase
    .from('categories')
    .update({
      ...(parsed.data.name !== undefined ? { name: parsed.data.name } : {}),
      ...(parsed.data.slug !== undefined ? { slug: parsed.data.slug } : {}),
      ...(parsed.data.description !== undefined
        ? { description: parsed.data.description }
        : {}),
      ...(parsed.data.display_order !== undefined
        ? { display_order: parsed.data.display_order }
        : {}),
      ...(parsed.data.status !== undefined
        ? { status: parsed.data.status }
        : {}),
    })
    .eq('id', id)
    .select('*')
    .single()

  if (error) {
    throw mapSupabaseError(error, 'Failed to update category')
  }

  return data
}

export async function reorderCategories(
  supabase: SupabaseClient<Database>,
  orderedIds: string[],
): Promise<void> {
  await requireAdmin(supabase)

  const parsed = reorderIdsSchema.safeParse(orderedIds)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid category order payload.',
      parsed.error.issues,
    )
  }

  for (let index = 0; index < parsed.data.length; index += 1) {
    const categoryId = parsed.data[index]
    const { error } = await supabase
      .from('categories')
      .update({ display_order: index })
      .eq('id', categoryId)

    if (error) {
      throw mapSupabaseError(error, 'Failed to reorder categories')
    }
  }
}

export async function deleteCategory(
  supabase: SupabaseClient<Database>,
  id: string,
  options: { detachProjects?: boolean } = {},
): Promise<void> {
  await requireAdmin(supabase)

  const idCheck = uuidSchema.safeParse(id)
  if (!idCheck.success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid category ID.')
  }

  const { count, error: countError } = await supabase
    .from('projects')
    .select('id', { count: 'exact', head: true })
    .eq('category_id', id)

  if (countError) {
    throw mapSupabaseError(countError, 'Failed to validate category relationships')
  }

  const linkedCount = count ?? 0
  if (linkedCount > 0 && !options.detachProjects) {
    throw new ServiceError(
      'CONFLICT',
      `Cannot delete category because ${linkedCount} project(s) are assigned to it. Reassign those projects or confirm detaching them first.`,
      { linkedProjectCount: linkedCount },
    )
  }

  if (linkedCount > 0 && options.detachProjects) {
    const { error: detachError } = await supabase
      .from('projects')
      .update({ category_id: null })
      .eq('category_id', id)

    if (detachError) {
      throw mapSupabaseError(detachError, 'Failed to detach projects from category')
    }
  }

  const { error } = await supabase.from('categories').delete().eq('id', id)
  if (error) {
    throw mapSupabaseError(error, 'Failed to delete category')
  }
}

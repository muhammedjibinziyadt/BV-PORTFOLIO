import crypto from 'node:crypto'
import type { Category, CategoryWithProjectCount } from '@/types/database'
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
import { getMongoDb } from '@/lib/mongodb'
import { requireAdmin } from './auth.service'
import { mapMongoError, ServiceError } from './errors'

export async function listActiveCategories(): Promise<Category[]> {
  try {
    const db = await getMongoDb()
    return await db
      .collection<Category>('categories')
      .find({ status: 'active' }, { projection: { _id: 0 } })
      .sort({ display_order: 1, created_at: 1 })
      .toArray()
  } catch (err) {
    throw mapMongoError(err, 'Failed to fetch active categories')
  }
}

export async function listAllCategories(): Promise<Category[]> {
  await requireAdmin()
  try {
    const db = await getMongoDb()
    return await db
      .collection<Category>('categories')
      .find({}, { projection: { _id: 0 } })
      .sort({ display_order: 1, created_at: 1 })
      .toArray()
  } catch (err) {
    throw mapMongoError(err, 'Failed to fetch categories')
  }
}

export async function listAllCategoriesWithCounts(): Promise<
  CategoryWithProjectCount[]
> {
  await requireAdmin()
  try {
    const db = await getMongoDb()
    const [categories, projects] = await Promise.all([
      db
        .collection<Category>('categories')
        .find({}, { projection: { _id: 0 } })
        .sort({ display_order: 1, created_at: 1 })
        .toArray(),
      db
        .collection<{ id: string; category_id?: string | null }>('projects')
        .find({}, { projection: { _id: 0, id: 1, category_id: 1 } })
        .toArray(),
    ])

    const counts = new Map<string, number>()
    for (const p of projects) {
      if (p.category_id) {
        counts.set(p.category_id, (counts.get(p.category_id) ?? 0) + 1)
      }
    }

    return categories.map((cat) => ({
      ...cat,
      project_count: counts.get(cat.id) ?? 0,
    }))
  } catch (err) {
    throw mapMongoError(err, 'Failed to count category relationships')
  }
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  const parsedSlug = slugSchema.safeParse(slug)
  if (!parsedSlug.success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid category slug.')
  }

  try {
    const db = await getMongoDb()
    return await db
      .collection<Category>('categories')
      .findOne(
        { slug: parsedSlug.data, status: 'active' },
        { projection: { _id: 0 } },
      )
  } catch (err) {
    throw mapMongoError(err, 'Failed to load category')
  }
}

export async function createCategory(
  input: CreateCategoryInput,
): Promise<Category> {
  await requireAdmin()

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

  const doc: Category = {
    id: crypto.randomUUID(),
    name: parsed.data.name,
    slug: slugCheck.data,
    description: parsed.data.description ?? null,
    display_order: parsed.data.display_order,
    status: parsed.data.status,
    created_at: new Date().toISOString(),
  }

  try {
    const db = await getMongoDb()
    await db.collection<Category>('categories').insertOne({ ...doc })
    return doc
  } catch (err) {
    throw mapMongoError(err, 'Failed to create category')
  }
}

export async function updateCategory(
  id: string,
  input: UpdateCategoryInput,
): Promise<Category> {
  await requireAdmin()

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

  const updates: Partial<Category> = {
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
  }

  try {
    const db = await getMongoDb()
    const updated = await db
      .collection<Category>('categories')
      .findOneAndUpdate(
        { id },
        { $set: updates },
        { returnDocument: 'after', projection: { _id: 0 } },
      )
    if (!updated) {
      throw new ServiceError('NOT_FOUND', 'Category not found.')
    }
    return updated
  } catch (err) {
    throw mapMongoError(err, 'Failed to update category')
  }
}

export async function reorderCategories(orderedIds: string[]): Promise<void> {
  await requireAdmin()

  const parsed = reorderIdsSchema.safeParse(orderedIds)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid category order payload.',
      parsed.error.issues,
    )
  }

  try {
    const db = await getMongoDb()
    await Promise.all(
      parsed.data.map((categoryId, index) =>
        db
          .collection<Category>('categories')
          .updateOne({ id: categoryId }, { $set: { display_order: index } }),
      ),
    )
  } catch (err) {
    throw mapMongoError(err, 'Failed to reorder categories')
  }
}

export async function deleteCategory(
  id: string,
  options: { detachProjects?: boolean } = {},
): Promise<void> {
  await requireAdmin()

  const idCheck = uuidSchema.safeParse(id)
  if (!idCheck.success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid category ID.')
  }

  try {
    const db = await getMongoDb()
    const count = await db
      .collection('projects')
      .countDocuments({ category_id: id })

    if (count > 0 && !options.detachProjects) {
      throw new ServiceError(
        'CONFLICT',
        `Cannot delete this category because ${count} project(s) still reference it. Reassign them or pass detachProjects=true.`,
      )
    }

    if (count > 0 && options.detachProjects) {
      await db
        .collection('projects')
        .updateMany({ category_id: id }, { $set: { category_id: null } })
    }

    const res = await db.collection('categories').deleteOne({ id })
    if (res.deletedCount === 0) {
      throw new ServiceError('NOT_FOUND', 'Category not found.')
    }
  } catch (err) {
    throw mapMongoError(err, 'Failed to delete category')
  }
}

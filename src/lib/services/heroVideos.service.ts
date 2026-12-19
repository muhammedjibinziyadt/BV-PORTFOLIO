import crypto from 'node:crypto'
import type { HeroVideo, SiteSettings } from '@/types/database'
import {
  createHeroVideoSchema,
  heroVideoSettingsSchema,
  updateHeroVideoSchema,
  type CreateHeroVideoInput,
  type UpdateHeroVideoInput,
  type UpdateHeroVideoSettingsInput,
} from '@/lib/schemas/heroVideo'
import { uuidSchema } from '@/lib/schemas/url'
import { sanitizeTextMetadata } from '@/lib/media/videoEmbed'
import { getMongoDb } from '@/lib/mongodb'
import { deleteGridFSPaths } from '@/lib/mongodb/gridfs'
import { HERO_VIDEOS_BUCKET } from '@/lib/media/heroVideoStorage'
import { requireAdmin } from './auth.service'
import { mapMongoError, ServiceError } from './errors'

export function isHeroVideoSchemaMissingError(_err: unknown): boolean {
  return false
}

export async function listActiveHeroVideosPublic(
  maxActive = 5,
): Promise<HeroVideo[]> {
  const safeLimit = Math.min(Math.max(1, maxActive), 12)
  try {
    const db = await getMongoDb()
    return await db
      .collection<HeroVideo>('hero_videos')
      .find({ is_active: true }, { projection: { _id: 0 } })
      .sort({ display_order: 1, created_at: -1 })
      .limit(safeLimit)
      .toArray()
  } catch (err) {
    throw mapMongoError(err, 'Failed to load hero videos')
  }
}

export async function listAllHeroVideosAdmin(): Promise<HeroVideo[]> {
  await requireAdmin()
  try {
    const db = await getMongoDb()
    return await db
      .collection<HeroVideo>('hero_videos')
      .find({}, { projection: { _id: 0 } })
      .sort({ display_order: 1, created_at: -1 })
      .toArray()
  } catch (err) {
    throw mapMongoError(err, 'Failed to load hero videos')
  }
}

export async function getHeroVideoSettings(): Promise<{
  maxActiveVideos: number
  maxSizeMb: number
}> {
  try {
    const db = await getMongoDb()
    const data = await db
      .collection<SiteSettings>('site_settings')
      .findOne(
        { id: 'default' },
        {
          projection: {
            _id: 0,
            hero_max_active_videos: 1,
            hero_video_max_size_mb: 1,
          },
        },
      )

    if (!data) {
      return { maxActiveVideos: 5, maxSizeMb: 25 }
    }

    return {
      maxActiveVideos: data.hero_max_active_videos ?? 5,
      maxSizeMb: data.hero_video_max_size_mb ?? 25,
    }
  } catch {
    return { maxActiveVideos: 5, maxSizeMb: 25 }
  }
}

export async function updateHeroVideoSettingsAdmin(
  input: UpdateHeroVideoSettingsInput,
): Promise<{ maxActiveVideos: number; maxSizeMb: number }> {
  await requireAdmin()

  const parsed = heroVideoSettingsSchema.safeParse(input)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid hero video settings.',
      parsed.error.issues,
    )
  }

  try {
    const db = await getMongoDb()
    await db.collection<SiteSettings>('site_settings').updateOne(
      { id: 'default' },
      {
        $set: {
          hero_max_active_videos: parsed.data.hero_max_active_videos,
          hero_video_max_size_mb: parsed.data.hero_video_max_size_mb,
          updated_at: new Date().toISOString(),
        },
      },
      { upsert: true },
    )

    return {
      maxActiveVideos: parsed.data.hero_max_active_videos,
      maxSizeMb: parsed.data.hero_video_max_size_mb,
    }
  } catch (err) {
    throw mapMongoError(err, 'Failed to save hero video limits')
  }
}

async function assertWithinActiveHeroLimit(excludeId?: string): Promise<void> {
  const db = await getMongoDb()
  const [{ maxActiveVideos }, activeRows] = await Promise.all([
    getHeroVideoSettings(),
    db
      .collection<HeroVideo>('hero_videos')
      .find({ is_active: true }, { projection: { _id: 0, id: 1 } })
      .toArray(),
  ])

  const activeCount = activeRows.filter((r) => r.id !== excludeId).length
  if (activeCount >= maxActiveVideos) {
    throw new ServiceError(
      'CONFLICT',
      `Maximum active Hero videos limit (${maxActiveVideos}) reached. Disable an existing active video or increase the maximum active limit first.`,
    )
  }
}

export async function createHeroVideoAdmin(
  input: CreateHeroVideoInput,
): Promise<HeroVideo> {
  await requireAdmin()

  const parsed = createHeroVideoSchema.safeParse(input)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid hero video payload.',
      parsed.error.issues,
    )
  }

  const d = parsed.data
  try {
    const db = await getMongoDb()

    if (d.file_hash) {
      const existingHash = await db
        .collection<HeroVideo>('hero_videos')
        .findOne(
          { file_hash: d.file_hash },
          { projection: { _id: 0, id: 1, title: 1 } },
        )

      if (existingHash) {
        throw new ServiceError(
          'CONFLICT',
          `This video file is already uploaded as "${existingHash.title}".`,
        )
      }
    }

    if (d.is_active) {
      await assertWithinActiveHeroLimit()
    }

    const now = new Date().toISOString()
    const doc: HeroVideo = {
      id: crypto.randomUUID(),
      title: sanitizeTextMetadata(d.title) ?? d.title,
      video_storage_path: d.video_storage_path,
      video_url: d.video_url,
      thumbnail_storage_path: d.thumbnail_storage_path ?? null,
      thumbnail_url: d.thumbnail_url ?? null,
      file_size_bytes: d.file_size_bytes ?? null,
      file_hash: d.file_hash ?? null,
      mime_type: d.mime_type,
      display_order: d.display_order,
      is_active: d.is_active,
      created_at: now,
      updated_at: now,
    }

    await db.collection<HeroVideo>('hero_videos').insertOne({ ...doc })
    return doc
  } catch (err) {
    throw mapMongoError(err, 'Failed to save hero video metadata')
  }
}

export async function updateHeroVideoAdmin(
  id: string,
  input: UpdateHeroVideoInput,
): Promise<HeroVideo> {
  await requireAdmin()

  if (!uuidSchema.safeParse(id).success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid hero video ID.')
  }

  const parsed = updateHeroVideoSchema.safeParse(input)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid hero video update payload.',
      parsed.error.issues,
    )
  }

  try {
    const db = await getMongoDb()
    const existing = await db
      .collection<HeroVideo>('hero_videos')
      .findOne({ id }, { projection: { _id: 0 } })

    if (!existing) {
      throw new ServiceError('NOT_FOUND', 'Hero video record not found.')
    }

    const d = parsed.data
    if (d.is_active === true && !existing.is_active) {
      await assertWithinActiveHeroLimit(id)
    }

    const updates: Partial<HeroVideo> = {
      ...(d.title !== undefined
        ? { title: sanitizeTextMetadata(d.title) ?? d.title }
        : {}),
      ...(d.thumbnail_storage_path !== undefined
        ? { thumbnail_storage_path: d.thumbnail_storage_path }
        : {}),
      ...(d.thumbnail_url !== undefined ? { thumbnail_url: d.thumbnail_url } : {}),
      ...(d.display_order !== undefined ? { display_order: d.display_order } : {}),
      ...(d.is_active !== undefined ? { is_active: d.is_active } : {}),
      updated_at: new Date().toISOString(),
    }

    const updated = await db
      .collection<HeroVideo>('hero_videos')
      .findOneAndUpdate(
        { id },
        { $set: updates },
        { returnDocument: 'after', projection: { _id: 0 } },
      )

    if (!updated) {
      throw new ServiceError('NOT_FOUND', 'Hero video record not found.')
    }

    if (
      d.thumbnail_storage_path !== undefined &&
      existing.thumbnail_storage_path &&
      d.thumbnail_storage_path !== existing.thumbnail_storage_path
    ) {
      await deleteGridFSPaths(db, HERO_VIDEOS_BUCKET, [
        existing.thumbnail_storage_path,
      ]).catch(() => undefined)
    }

    return updated
  } catch (err) {
    throw mapMongoError(err, 'Failed to update hero video')
  }
}

export async function reorderHeroVideosAdmin(
  orderedIds: string[],
): Promise<void> {
  await requireAdmin()
  try {
    const db = await getMongoDb()
    const now = new Date().toISOString()
    await Promise.all(
      orderedIds.map((id, index) =>
        db
          .collection<HeroVideo>('hero_videos')
          .updateOne(
            { id },
            { $set: { display_order: index, updated_at: now } },
          ),
      ),
    )
  } catch (err) {
    throw mapMongoError(err, 'Failed to reorder hero videos')
  }
}

export async function deleteHeroVideoAdmin(id: string): Promise<void> {
  await requireAdmin()

  if (!uuidSchema.safeParse(id).success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid hero video ID.')
  }

  try {
    const db = await getMongoDb()
    const existing = await db
      .collection<HeroVideo>('hero_videos')
      .findOne({ id }, { projection: { _id: 0 } })

    if (!existing) {
      throw new ServiceError('NOT_FOUND', 'Hero video record not found.')
    }

    await deleteGridFSPaths(db, HERO_VIDEOS_BUCKET, [
      existing.video_storage_path,
      existing.thumbnail_storage_path,
    ]).catch(() => undefined)

    await db.collection<HeroVideo>('hero_videos').deleteOne({ id })
  } catch (err) {
    throw mapMongoError(err, 'Failed to delete hero video record')
  }
}

import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, HeroVideo } from '@/types/database'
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
import { deleteHeroStoragePaths } from '@/lib/media/heroVideoStorage'
import { requireAdmin } from './auth.service'
import { mapSupabaseError, ServiceError } from './errors'

export function isHeroVideoSchemaMissingError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const e = err as {
    code?: unknown
    message?: unknown
    details?: { code?: unknown; message?: unknown } | unknown
  }
  const code = typeof e.code === 'string' ? e.code : ''
  const nestedCode =
    e.details && typeof e.details === 'object' && 'code' in e.details
      ? String((e.details as { code?: unknown }).code ?? '')
      : ''
  const msg = typeof e.message === 'string' ? e.message.toLowerCase() : ''
  const nestedMsg =
    e.details && typeof e.details === 'object' && 'message' in e.details
      ? String((e.details as { message?: unknown }).message ?? '').toLowerCase()
      : ''

  for (const c of [code, nestedCode]) {
    if (c === 'PGRST205' || c === 'PGRST200' || c === '42P01' || c === '42703') {
      return true
    }
  }
  const combined = `${msg} ${nestedMsg}`
  return (
    combined.includes('schema cache') ||
    combined.includes('does not exist') ||
    combined.includes('could not find the table') ||
    combined.includes('bucket not found')
  )
}

export async function listActiveHeroVideosPublic(
  supabase: SupabaseClient<Database>,
  maxActive = 5,
): Promise<HeroVideo[]> {
  const safeLimit = Math.min(Math.max(1, maxActive), 12)
  const { data, error } = await supabase
    .from('hero_videos')
    .select('*')
    .eq('is_active', true)
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false })
    .limit(safeLimit)

  if (error) {
    if (isHeroVideoSchemaMissingError(error)) {
      return []
    }
    throw mapSupabaseError(error, 'Failed to load hero videos')
  }

  return data ?? []
}

export async function listAllHeroVideosAdmin(
  supabase: SupabaseClient<Database>,
): Promise<HeroVideo[]> {
  await requireAdmin(supabase)

  const { data, error } = await supabase
    .from('hero_videos')
    .select('*')
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: false })

  if (error) {
    throw mapSupabaseError(error, 'Failed to load hero videos')
  }

  return data ?? []
}

export async function getHeroVideoSettings(
  supabase: SupabaseClient<Database>,
): Promise<{ maxActiveVideos: number; maxSizeMb: number }> {
  const { data, error } = await supabase
    .from('site_settings')
    .select('hero_max_active_videos, hero_video_max_size_mb')
    .eq('id', 'default')
    .maybeSingle()

  if (error || !data) {
    return { maxActiveVideos: 5, maxSizeMb: 25 }
  }

  return {
    maxActiveVideos: data.hero_max_active_videos ?? 5,
    maxSizeMb: data.hero_video_max_size_mb ?? 25,
  }
}

export async function updateHeroVideoSettingsAdmin(
  supabase: SupabaseClient<Database>,
  input: UpdateHeroVideoSettingsInput,
): Promise<{ maxActiveVideos: number; maxSizeMb: number }> {
  await requireAdmin(supabase)

  const parsed = heroVideoSettingsSchema.safeParse(input)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid hero video settings.',
      parsed.error.issues,
    )
  }

  const { data, error } = await supabase
    .from('site_settings')
    .update({
      hero_max_active_videos: parsed.data.hero_max_active_videos,
      hero_video_max_size_mb: parsed.data.hero_video_max_size_mb,
    })
    .eq('id', 'default')
    .select('hero_max_active_videos, hero_video_max_size_mb')
    .single()

  if (error) {
    throw mapSupabaseError(error, 'Failed to save hero video limits')
  }

  return {
    maxActiveVideos:
      data.hero_max_active_videos ?? parsed.data.hero_max_active_videos,
    maxSizeMb: data.hero_video_max_size_mb ?? parsed.data.hero_video_max_size_mb,
  }
}

async function assertWithinActiveHeroLimit(
  supabase: SupabaseClient<Database>,
  excludeId?: string,
): Promise<void> {
  const [{ maxActiveVideos }, { data: activeRows, error }] = await Promise.all([
    getHeroVideoSettings(supabase),
    supabase.from('hero_videos').select('id').eq('is_active', true),
  ])

  if (error) {
    throw mapSupabaseError(error, 'Failed to verify active hero video limit')
  }

  const activeCount = (activeRows ?? []).filter((r) => r.id !== excludeId).length
  if (activeCount >= maxActiveVideos) {
    throw new ServiceError(
      'CONFLICT',
      `Maximum active Hero videos limit (${maxActiveVideos}) reached. Disable an existing active video or increase the maximum active limit first.`,
    )
  }
}

export async function createHeroVideoAdmin(
  supabase: SupabaseClient<Database>,
  input: CreateHeroVideoInput,
): Promise<HeroVideo> {
  await requireAdmin(supabase)

  const parsed = createHeroVideoSchema.safeParse(input)
  if (!parsed.success) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      parsed.error.issues[0]?.message ?? 'Invalid hero video payload.',
      parsed.error.issues,
    )
  }

  const d = parsed.data

  if (d.file_hash) {
    const { data: existingHash } = await supabase
      .from('hero_videos')
      .select('id, title')
      .eq('file_hash', d.file_hash)
      .maybeSingle()

    if (existingHash) {
      throw new ServiceError(
        'CONFLICT',
        `This video file is already uploaded as "${existingHash.title}".`,
      )
    }
  }

  if (d.is_active) {
    await assertWithinActiveHeroLimit(supabase)
  }

  const { data, error } = await supabase
    .from('hero_videos')
    .insert({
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
    })
    .select('*')
    .single()

  if (error) {
    throw mapSupabaseError(error, 'Failed to save hero video metadata')
  }

  return data
}

export async function updateHeroVideoAdmin(
  supabase: SupabaseClient<Database>,
  id: string,
  input: UpdateHeroVideoInput,
): Promise<HeroVideo> {
  await requireAdmin(supabase)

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

  const { data: existing, error: fetchErr } = await supabase
    .from('hero_videos')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (fetchErr) {
    throw mapSupabaseError(fetchErr, 'Failed to locate hero video')
  }
  if (!existing) {
    throw new ServiceError('NOT_FOUND', 'Hero video record not found.')
  }

  const d = parsed.data
  if (d.is_active === true && !existing.is_active) {
    await assertWithinActiveHeroLimit(supabase, id)
  }

  const { data, error } = await supabase
    .from('hero_videos')
    .update({
      ...(d.title !== undefined
        ? { title: sanitizeTextMetadata(d.title) ?? d.title }
        : {}),
      ...(d.thumbnail_storage_path !== undefined
        ? { thumbnail_storage_path: d.thumbnail_storage_path }
        : {}),
      ...(d.thumbnail_url !== undefined ? { thumbnail_url: d.thumbnail_url } : {}),
      ...(d.display_order !== undefined ? { display_order: d.display_order } : {}),
      ...(d.is_active !== undefined ? { is_active: d.is_active } : {}),
    })
    .eq('id', id)
    .select('*')
    .single()

  if (error) {
    throw mapSupabaseError(error, 'Failed to update hero video')
  }

  // Clean up replaced thumbnail from storage if changed
  if (
    d.thumbnail_storage_path !== undefined &&
    existing.thumbnail_storage_path &&
    d.thumbnail_storage_path !== existing.thumbnail_storage_path
  ) {
    await deleteHeroStoragePaths(supabase, [existing.thumbnail_storage_path]).catch(
      () => undefined,
    )
  }

  return data
}

export async function reorderHeroVideosAdmin(
  supabase: SupabaseClient<Database>,
  orderedIds: string[],
): Promise<void> {
  await requireAdmin(supabase)

  await Promise.all(
    orderedIds.map((id, index) =>
      supabase.from('hero_videos').update({ display_order: index }).eq('id', id),
    ),
  )
}

export async function deleteHeroVideoAdmin(
  supabase: SupabaseClient<Database>,
  id: string,
): Promise<void> {
  await requireAdmin(supabase)

  if (!uuidSchema.safeParse(id).success) {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid hero video ID.')
  }

  const { data: existing, error: fetchErr } = await supabase
    .from('hero_videos')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  if (fetchErr) {
    throw mapSupabaseError(fetchErr, 'Failed to load hero video for deletion')
  }
  if (!existing) {
    throw new ServiceError('NOT_FOUND', 'Hero video record not found.')
  }

  await deleteHeroStoragePaths(supabase, [
    existing.video_storage_path,
    existing.thumbnail_storage_path,
  ]).catch(() => undefined)

  const { error } = await supabase.from('hero_videos').delete().eq('id', id)
  if (error) {
    throw mapSupabaseError(error, 'Failed to delete hero video record')
  }
}

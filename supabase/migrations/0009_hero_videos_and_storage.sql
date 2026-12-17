-- Migration 0009: Hero Video Manager & Dedicated Storage Bucket
-- Project: BETROVERSE — AGENCY SHOWCASE
-- Safe, backward-compatible migration preserving all existing tables, buckets, and records.

-- ---------------------------------------------------------------------------
-- 1. Dedicated Storage Bucket for Hero Showcase Videos & Thumbnails
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'hero-videos',
  'hero-videos',
  true,
  52428800, -- 50 MB max bucket limit (app enforces configurable limit up to 50 MB)
  ARRAY[
    'video/mp4',
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/avif'
  ]
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public read access for delivering active hero videos & thumbnails
DROP POLICY IF EXISTS "hero_videos_bucket_public_read" ON storage.objects;
CREATE POLICY "hero_videos_bucket_public_read"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'hero-videos');

-- Admin-only upload
DROP POLICY IF EXISTS "hero_videos_bucket_admin_insert" ON storage.objects;
CREATE POLICY "hero_videos_bucket_admin_insert"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'hero-videos'
    AND public.is_admin()
  );

-- Admin-only update
DROP POLICY IF EXISTS "hero_videos_bucket_admin_update" ON storage.objects;
CREATE POLICY "hero_videos_bucket_admin_update"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'hero-videos'
    AND public.is_admin()
  )
  WITH CHECK (
    bucket_id = 'hero-videos'
    AND public.is_admin()
  );

-- Admin-only delete
DROP POLICY IF EXISTS "hero_videos_bucket_admin_delete" ON storage.objects;
CREATE POLICY "hero_videos_bucket_admin_delete"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'hero-videos'
    AND public.is_admin()
  );

-- ---------------------------------------------------------------------------
-- 2. Extend site_settings with configurable Hero Video limits
-- ---------------------------------------------------------------------------
ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS hero_max_active_videos integer NOT NULL DEFAULT 5
    CHECK (hero_max_active_videos >= 1 AND hero_max_active_videos <= 12),
  ADD COLUMN IF NOT EXISTS hero_video_max_size_mb integer NOT NULL DEFAULT 25
    CHECK (hero_video_max_size_mb >= 5 AND hero_video_max_size_mb <= 50);

-- ---------------------------------------------------------------------------
-- 3. Minimal Hero Videos Metadata Table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.hero_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  video_storage_path text NOT NULL,
  video_url text NOT NULL,
  thumbnail_storage_path text,
  thumbnail_url text,
  file_size_bytes bigint CHECK (file_size_bytes IS NULL OR file_size_bytes >= 0),
  file_hash text,
  mime_type text NOT NULL DEFAULT 'video/mp4',
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_hero_videos_active_order
  ON public.hero_videos (is_active, display_order ASC, created_at ASC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_hero_videos_unique_hash
  ON public.hero_videos (file_hash)
  WHERE file_hash IS NOT NULL;

DROP TRIGGER IF EXISTS trg_hero_videos_updated_at ON public.hero_videos;
CREATE TRIGGER trg_hero_videos_updated_at
  BEFORE UPDATE ON public.hero_videos
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.hero_videos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "hero_videos_public_read_active" ON public.hero_videos;
CREATE POLICY "hero_videos_public_read_active"
  ON public.hero_videos
  FOR SELECT
  TO anon, authenticated
  USING (is_active = true OR public.is_admin());

DROP POLICY IF EXISTS "hero_videos_admin_insert" ON public.hero_videos;
CREATE POLICY "hero_videos_admin_insert"
  ON public.hero_videos
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "hero_videos_admin_update" ON public.hero_videos;
CREATE POLICY "hero_videos_admin_update"
  ON public.hero_videos
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "hero_videos_admin_delete" ON public.hero_videos;
CREATE POLICY "hero_videos_admin_delete"
  ON public.hero_videos
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- Allow 'hero_video' in admin_activity_logs
ALTER TABLE public.admin_activity_logs
  DROP CONSTRAINT IF EXISTS admin_activity_logs_entity_type_check;

ALTER TABLE public.admin_activity_logs
  ADD CONSTRAINT admin_activity_logs_entity_type_check
  CHECK (entity_type IN ('project', 'category', 'media', 'settings', 'client', 'hero_video'));

NOTIFY pgrst, 'reload schema';

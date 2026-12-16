-- Migration 0004: Advanced External Video Integration Fields on project_media
-- Project: BETROVERSE — AGENCY SHOWCASE
-- Safe, backward-compatible migration extending existing project_media table.

ALTER TABLE public.project_media
  ADD COLUMN IF NOT EXISTS title text,
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS original_url text,
  ADD COLUMN IF NOT EXISTS embed_url text,
  ADD COLUMN IF NOT EXISTS category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS featured boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'published'
    CHECK (status IN ('draft', 'published'));

-- Expand embed_provider constraint to include youtube_short explicitly
ALTER TABLE public.project_media
  DROP CONSTRAINT IF EXISTS project_media_embed_provider_check;

ALTER TABLE public.project_media
  ADD CONSTRAINT project_media_embed_provider_check CHECK (
    embed_provider IS NULL
    OR embed_provider IN (
      'instagram_reel',
      'instagram_post',
      'youtube',
      'youtube_short',
      'vimeo'
    )
  );

CREATE INDEX IF NOT EXISTS idx_project_media_video_showcase
  ON public.project_media (media_type, status, featured, display_order);

CREATE INDEX IF NOT EXISTS idx_project_media_category_id
  ON public.project_media (category_id);

-- Update public read policy so unpublished/draft media items remain hidden publicly
DROP POLICY IF EXISTS "project_media_public_read_published" ON public.project_media;
CREATE POLICY "project_media_public_read_published"
  ON public.project_media
  FOR SELECT
  TO anon, authenticated
  USING (
    public.is_admin()
    OR (
      status = 'published'
      AND EXISTS (
        SELECT 1
        FROM public.projects p
        WHERE p.id = project_media.project_id
          AND p.status = 'published'
      )
    )
  );

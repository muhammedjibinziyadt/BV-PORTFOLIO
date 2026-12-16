-- Migration 0002: Supabase Storage Bucket & Policies for Image Media Only
-- Project: BETROVERSE — AGENCY SHOWCASE
-- Videos are NEVER stored in Supabase Storage; only image MIME types are permitted.

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'portfolio-images',
  'portfolio-images',
  true,
  10485760, -- 10 MB per image
  ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/avif',
    'image/gif',
    'image/svg+xml'
  ]
)
ON CONFLICT (id) DO UPDATE
SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public read access for delivering published portfolio images
DROP POLICY IF EXISTS "portfolio_images_public_read" ON storage.objects;
CREATE POLICY "portfolio_images_public_read"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'portfolio-images');

-- Admin-only upload/insert
DROP POLICY IF EXISTS "portfolio_images_admin_insert" ON storage.objects;
CREATE POLICY "portfolio_images_admin_insert"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'portfolio-images'
    AND public.is_admin()
  );

-- Admin-only update
DROP POLICY IF EXISTS "portfolio_images_admin_update" ON storage.objects;
CREATE POLICY "portfolio_images_admin_update"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'portfolio-images'
    AND public.is_admin()
  )
  WITH CHECK (
    bucket_id = 'portfolio-images'
    AND public.is_admin()
  );

-- Admin-only delete
DROP POLICY IF EXISTS "portfolio_images_admin_delete" ON storage.objects;
CREATE POLICY "portfolio_images_admin_delete"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'portfolio-images'
    AND public.is_admin()
  );

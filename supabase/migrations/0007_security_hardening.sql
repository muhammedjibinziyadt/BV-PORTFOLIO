-- Migration 0007: Security Hardening (Storage Raster-Only Policy & Function search_path)
-- Project: BETROVERSE — AGENCY SHOWCASE
-- Safe, non-destructive security hardening migration.

-- 1. Restrict portfolio-images bucket to safe raster formats (disallow SVG uploads to prevent Stored XSS)
UPDATE storage.buckets
SET allowed_mime_types = ARRAY[
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif'
]
WHERE id = 'portfolio-images';

-- 2. Harden handle_updated_at trigger function with explicit search_path
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

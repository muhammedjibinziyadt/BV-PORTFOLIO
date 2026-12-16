-- Migration 0006: Per-Project SEO Metadata Fields
-- Project: BETROVERSE — AGENCY SHOWCASE
-- Safe, backward-compatible migration adding optional SEO overrides to projects.

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS seo_title text,
  ADD COLUMN IF NOT EXISTS seo_description text,
  ADD COLUMN IF NOT EXISTS og_image_url text;

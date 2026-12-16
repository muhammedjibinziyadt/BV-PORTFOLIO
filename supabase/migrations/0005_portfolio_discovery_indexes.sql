-- Migration 0005: Portfolio Discovery Indexes for Combined Filtering, Search & Sorting
-- Project: BETROVERSE — AGENCY SHOWCASE
-- Safe, non-destructive index additions on existing tables.

CREATE INDEX IF NOT EXISTS idx_project_media_type_provider_status
  ON public.project_media (media_type, embed_provider, status, project_id);

CREATE INDEX IF NOT EXISTS idx_projects_published_created_at
  ON public.projects (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_projects_published_featured_order
  ON public.projects (status, featured DESC, display_order ASC);

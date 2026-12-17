-- ===========================================================================
-- SOURCE: 0001_initial_schema.sql
-- ===========================================================================
-- Migration 0001: Core Portfolio Schema, Relationships, Indexes, and RLS
-- Project: BETROVERSE — AGENCY SHOWCASE
-- Safe, idempotent migration (non-destructive).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- Utility Trigger: automatically keep updated_at current on row updates
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- 1. Admin Profiles
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  role text NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'super_admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_profiles_user_id
  ON public.admin_profiles (user_id);

-- Helper function used across RLS policies to verify active admin privileges
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles
    WHERE user_id = auth.uid()
      AND role IN ('admin', 'super_admin')
  );
$$;

-- ---------------------------------------------------------------------------
-- 2. Categories
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  display_order integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_categories_status_order
  ON public.categories (status, display_order);

-- ---------------------------------------------------------------------------
-- 3. Projects
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  slug text NOT NULL UNIQUE,
  description text,
  client_name text,
  category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  project_type text,
  thumbnail_url text,
  featured boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_projects_status_order
  ON public.projects (status, display_order);

CREATE INDEX IF NOT EXISTS idx_projects_featured_status
  ON public.projects (featured, status, display_order);

CREATE INDEX IF NOT EXISTS idx_projects_category_id
  ON public.projects (category_id);

DROP TRIGGER IF EXISTS trg_projects_updated_at ON public.projects;
CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Project Media (Images via Storage + External Video Embeds Only)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.project_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  media_type text NOT NULL CHECK (media_type IN ('image', 'video')),
  media_url text NOT NULL,
  thumbnail_url text,
  embed_provider text CHECK (
    embed_provider IS NULL
    OR embed_provider IN ('instagram_reel', 'instagram_post', 'youtube', 'vimeo')
  ),
  display_order integer NOT NULL DEFAULT 0,
  -- Image/embed metadata columns
  storage_path text,
  mime_type text,
  file_size bigint,
  width integer,
  height integer,
  alt_text text,
  caption text,
  embed_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  -- Enforce workflow separation:
  -- 1) Videos must specify an external embed_provider and must not store a Storage path.
  -- 2) Images must not specify a video embed_provider.
  CONSTRAINT chk_project_media_workflow CHECK (
    (media_type = 'image' AND embed_provider IS NULL)
    OR (media_type = 'video' AND embed_provider IS NOT NULL AND storage_path IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_project_media_project_order
  ON public.project_media (project_id, display_order);

-- ---------------------------------------------------------------------------
-- Row Level Security (RLS)
-- ---------------------------------------------------------------------------
ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_media ENABLE ROW LEVEL SECURITY;

-- Admin Profiles:
-- Users may view only their own profile (or admins can list admin profiles).
-- No client-side INSERT/UPDATE/DELETE policies exist, preventing privilege self-escalation.
DROP POLICY IF EXISTS "admin_profiles_select_own_or_admin" ON public.admin_profiles;
CREATE POLICY "admin_profiles_select_own_or_admin"
  ON public.admin_profiles
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id OR public.is_admin());

-- Categories:
-- Public reads active categories; admins read and manage all categories.
DROP POLICY IF EXISTS "categories_public_read_active" ON public.categories;
CREATE POLICY "categories_public_read_active"
  ON public.categories
  FOR SELECT
  TO anon, authenticated
  USING (status = 'active' OR public.is_admin());

DROP POLICY IF EXISTS "categories_admin_insert" ON public.categories;
CREATE POLICY "categories_admin_insert"
  ON public.categories
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "categories_admin_update" ON public.categories;
CREATE POLICY "categories_admin_update"
  ON public.categories
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "categories_admin_delete" ON public.categories;
CREATE POLICY "categories_admin_delete"
  ON public.categories
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- Projects:
-- Public reads published projects only; admins read and manage all projects.
DROP POLICY IF EXISTS "projects_public_read_published" ON public.projects;
CREATE POLICY "projects_public_read_published"
  ON public.projects
  FOR SELECT
  TO anon, authenticated
  USING (status = 'published' OR public.is_admin());

DROP POLICY IF EXISTS "projects_admin_insert" ON public.projects;
CREATE POLICY "projects_admin_insert"
  ON public.projects
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "projects_admin_update" ON public.projects;
CREATE POLICY "projects_admin_update"
  ON public.projects
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "projects_admin_delete" ON public.projects;
CREATE POLICY "projects_admin_delete"
  ON public.projects
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- Project Media:
-- Public reads media belonging to published projects; admins manage all media.
DROP POLICY IF EXISTS "project_media_public_read_published" ON public.project_media;
CREATE POLICY "project_media_public_read_published"
  ON public.project_media
  FOR SELECT
  TO anon, authenticated
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1
      FROM public.projects p
      WHERE p.id = project_media.project_id
        AND p.status = 'published'
    )
  );

DROP POLICY IF EXISTS "project_media_admin_insert" ON public.project_media;
CREATE POLICY "project_media_admin_insert"
  ON public.project_media
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "project_media_admin_update" ON public.project_media;
CREATE POLICY "project_media_admin_update"
  ON public.project_media
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "project_media_admin_delete" ON public.project_media;
CREATE POLICY "project_media_admin_delete"
  ON public.project_media
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- ===========================================================================
-- SOURCE: 0002_storage_portfolio_media.sql
-- ===========================================================================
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

-- ===========================================================================
-- SOURCE: 0003_site_settings_and_activity.sql
-- ===========================================================================
-- Migration 0003: Website Content Settings, Admin Activity Logs, and Media Role Metadata
-- Project: BETROVERSE — AGENCY SHOWCASE
-- Safe, backward-compatible migration (non-destructive).

-- ---------------------------------------------------------------------------
-- 1. Extend project_media with optional media_role classification
-- ---------------------------------------------------------------------------
ALTER TABLE public.project_media
  ADD COLUMN IF NOT EXISTS media_role text NOT NULL DEFAULT 'gallery'
  CHECK (media_role IN ('poster', 'branding', 'gallery', 'thumbnail'));

-- ---------------------------------------------------------------------------
-- 2. Website Content Settings (Managed via Admin Dashboard)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.site_settings (
  id text PRIMARY KEY DEFAULT 'default' CHECK (id = 'default'),
  site_title text NOT NULL DEFAULT 'BETROVERSE — Creative & Digital Agency Showcase',
  brand_name text NOT NULL DEFAULT 'Betroverse',
  tagline text NOT NULL DEFAULT 'Your vision, our craft.',
  hero_badge text NOT NULL DEFAULT 'BETROVERSE — AGENCY SHOWCASE',
  hero_headline_primary text NOT NULL DEFAULT 'A creative studio for',
  hero_headline_secondary text NOT NULL DEFAULT 'bold digital craft.',
  hero_description text NOT NULL DEFAULT 'Betroverse partners with ambitious brands to build unmistakable identities, campaigns, and interactive web experiences.',
  agency_intro_heading text NOT NULL DEFAULT 'Built for brands that refuse to blend in.',
  agency_description text NOT NULL DEFAULT 'Betroverse combines strategic rigor with expressive craft—uniting identity design, social-first video storytelling, and modern web engineering into cohesive flagship launches.',
  contact_heading text NOT NULL DEFAULT 'Have a vision ready to launch?',
  contact_description text NOT NULL DEFAULT 'Tell us about your brand, campaign timeline, and creative goals.',
  contact_email text NOT NULL DEFAULT 'hello@betroverse.com',
  contact_phone text,
  contact_location text,
  social_links jsonb NOT NULL DEFAULT '[{"label":"Instagram","url":"https://www.instagram.com/"}]'::jsonb,
  marquee_items jsonb NOT NULL DEFAULT '["Brand Architecture","Creative Direction","Motion & Reels","Digital Experiences"]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_site_settings_updated_at ON public.site_settings;
CREATE TRIGGER trg_site_settings_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

INSERT INTO public.site_settings (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "site_settings_public_read" ON public.site_settings;
CREATE POLICY "site_settings_public_read"
  ON public.site_settings
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "site_settings_admin_insert" ON public.site_settings;
CREATE POLICY "site_settings_admin_insert"
  ON public.site_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "site_settings_admin_update" ON public.site_settings;
CREATE POLICY "site_settings_admin_update"
  ON public.site_settings
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "site_settings_admin_delete" ON public.site_settings;
CREATE POLICY "site_settings_admin_delete"
  ON public.site_settings
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- ---------------------------------------------------------------------------
-- 3. Admin Activity Logs (Audit trail for Dashboard Overview)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email text,
  action text NOT NULL,
  entity_type text NOT NULL CHECK (entity_type IN ('project', 'category', 'media', 'settings')),
  entity_id text,
  entity_label text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_created_at
  ON public.admin_activity_logs (created_at DESC);

ALTER TABLE public.admin_activity_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin_activity_logs_admin_select" ON public.admin_activity_logs;
CREATE POLICY "admin_activity_logs_admin_select"
  ON public.admin_activity_logs
  FOR SELECT
  TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS "admin_activity_logs_admin_insert" ON public.admin_activity_logs;
CREATE POLICY "admin_activity_logs_admin_insert"
  ON public.admin_activity_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

-- ===========================================================================
-- SOURCE: 0004_video_integration_fields.sql
-- ===========================================================================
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

-- ===========================================================================
-- SOURCE: 0005_portfolio_discovery_indexes.sql
-- ===========================================================================
-- Migration 0005: Portfolio Discovery Indexes for Combined Filtering, Search & Sorting
-- Project: BETROVERSE — AGENCY SHOWCASE
-- Safe, non-destructive index additions on existing tables.

CREATE INDEX IF NOT EXISTS idx_project_media_type_provider_status
  ON public.project_media (media_type, embed_provider, status, project_id);

CREATE INDEX IF NOT EXISTS idx_projects_published_created_at
  ON public.projects (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_projects_published_featured_order
  ON public.projects (status, featured DESC, display_order ASC);

-- ===========================================================================
-- SOURCE: 0006_project_seo_fields.sql
-- ===========================================================================
-- Migration 0006: Per-Project SEO Metadata Fields
-- Project: BETROVERSE — AGENCY SHOWCASE
-- Safe, backward-compatible migration adding optional SEO overrides to projects.

ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS seo_title text,
  ADD COLUMN IF NOT EXISTS seo_description text,
  ADD COLUMN IF NOT EXISTS og_image_url text;

-- ===========================================================================
-- SOURCE: 0007_security_hardening.sql
-- ===========================================================================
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

-- ===========================================================================
-- 8. Register bv-portfolio@betroverse.com as super_admin (if user exists)
-- ===========================================================================
INSERT INTO public.admin_profiles (user_id, email, role)
SELECT id, email, 'super_admin'
FROM auth.users
WHERE lower(email) = 'bv-portfolio@betroverse.com'
ON CONFLICT (user_id) DO NOTHING;

NOTIFY pgrst, 'reload schema';

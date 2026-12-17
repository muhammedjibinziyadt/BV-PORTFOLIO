-- Migration 0008: Client Portfolio Showcase, Visibility Controls & Featured Video Metrics
-- Project: BETROVERSE — AGENCY SHOWCASE
-- Safe, backward-compatible, non-destructive migration preserving all existing tables and data.

-- ---------------------------------------------------------------------------
-- 1. Clients Table (14 Core BETROVERSE Client Records)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.clients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  logo_url text,
  short_description text,
  industry text,
  work_categories text[] NOT NULL DEFAULT '{}'::text[],
  featured boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_clients_status_order
  ON public.clients (status, display_order ASC, created_at ASC);

DROP TRIGGER IF EXISTS trg_clients_updated_at ON public.clients;
CREATE TRIGGER trg_clients_updated_at
  BEFORE UPDATE ON public.clients
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "clients_public_read_active" ON public.clients;
CREATE POLICY "clients_public_read_active"
  ON public.clients
  FOR SELECT
  TO anon, authenticated
  USING (status = 'active' OR public.is_admin());

DROP POLICY IF EXISTS "clients_admin_insert" ON public.clients;
CREATE POLICY "clients_admin_insert"
  ON public.clients
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "clients_admin_update" ON public.clients;
CREATE POLICY "clients_admin_update"
  ON public.clients
  FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "clients_admin_delete" ON public.clients;
CREATE POLICY "clients_admin_delete"
  ON public.clients
  FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- Seed the 14 existing Betroverse client records safely (preserving any edits)
INSERT INTO public.clients (name, slug, short_description, industry, work_categories, display_order, status)
VALUES
  ('Nahdi Mandi', 'nahdi-mandi', 'Hospitality campaigns, social media creatives, posters, and viral video reels.', 'Hospitality & Dining', ARRAY['Social Media', 'Posters', 'Video Production'], 1, 'active'),
  ('Soofi Mandi', 'soofi-mandi', 'Brand storytelling, campaign posters, and high-retention culinary reels.', 'Hospitality & Dining', ARRAY['Branding', 'Posters', 'Motion Graphics'], 2, 'active'),
  ('Club Shawaya', 'club-shawaya', 'Promotional creatives, menu campaigns, and digital video showcases.', 'Hospitality & Dining', ARRAY['Campaigns', 'Graphic Design', 'Video Production'], 3, 'active'),
  ('MyLaban', 'mylaban', 'Product launch visuals, social media campaigns, and short-form video direction.', 'Beverage & Dessert', ARRAY['Branding', 'Social Media', 'Video Production'], 4, 'active'),
  ('Halwiyath', 'halwiyath', 'Artisanal visual direction, packaging posters, and promotional reels.', 'Confectionery & Sweets', ARRAY['Branding', 'Posters', 'Social Media'], 5, 'active'),
  ('Jamia Nadwiya Edavanna', 'jamia-nadwiya-edavanna', 'Institutional communication design, event posters, and documentary video production.', 'Education & Institution', ARRAY['Graphic Design', 'Posters', 'Video Production'], 6, 'active'),
  ('Corvex Fitness', 'corvex-fitness', 'High-energy fitness campaigns, motivational reels, and digital branding.', 'Fitness & Wellness', ARRAY['Branding', 'Campaigns', 'Video Production'], 7, 'active'),
  ('Nice Mobiles', 'nice-mobiles', 'Retail offer posters, product launch reels, and commercial campaigns.', 'Retail & Consumer Tech', ARRAY['Posters', 'Social Media', 'Campaigns'], 8, 'active'),
  ('Alain Architecture', 'alain-architecture', 'Architectural showcase presentation, minimal brand identity, and project films.', 'Architecture & Design', ARRAY['Branding', 'Graphic Design', 'Video Production'], 9, 'active'),
  ('Gourmet Cloud Kitchen', 'gourmet-cloud-kitchen', 'Digital-first culinary identity, delivery campaign graphics, and food reels.', 'Culinary & Cloud Kitchen', ARRAY['Branding', 'Social Media', 'Posters'], 10, 'active'),
  ('Celes Lifestyle', 'celes-lifestyle', 'Editorial lifestyle direction, fashion lookbooks, and visual storytelling.', 'Lifestyle & Fashion', ARRAY['Branding', 'Campaigns', 'Social Media'], 11, 'active'),
  ('Toi Cafe', 'toi-cafe', 'Cafe visual identity, atmospheric photography direction, and Instagram Reels.', 'Cafe & Specialty Coffee', ARRAY['Branding', 'Social Media', 'Video Production'], 12, 'active'),
  ('Al-Khaleej Tours and Travels', 'al-khaleej-tours-and-travels', 'Travel campaign posters, seasonal package creatives, and destination reels.', 'Travel & Tourism', ARRAY['Posters', 'Campaigns', 'Social Media'], 13, 'active'),
  ('Zufra Restaurant', 'zufra-restaurant', 'Signature dining creatives, campaign posters, and culinary video showcases.', 'Hospitality & Dining', ARRAY['Branding', 'Posters', 'Video Production'], 14, 'active')
ON CONFLICT (slug) DO NOTHING;

-- ---------------------------------------------------------------------------
-- 2. Extend public.projects with client_id and independent visibility flags
-- ---------------------------------------------------------------------------
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS show_in_portfolio boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_in_client_showcase boolean NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS idx_projects_client_id
  ON public.projects (client_id, status, display_order);

CREATE INDEX IF NOT EXISTS idx_projects_visibility
  ON public.projects (status, show_in_portfolio, show_in_client_showcase, display_order);

-- Backfill client_id for any existing projects whose client_name matches a client record
UPDATE public.projects p
SET client_id = c.id
FROM public.clients c
WHERE p.client_id IS NULL
  AND p.client_name IS NOT NULL
  AND lower(trim(p.client_name)) = lower(trim(c.name));

-- ---------------------------------------------------------------------------
-- 3. Extend public.project_media with client_id, visibility toggles, and verified metrics
-- ---------------------------------------------------------------------------
ALTER TABLE public.project_media
  ADD COLUMN IF NOT EXISTS client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS show_in_portfolio boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_in_client_showcase boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS show_in_featured_works boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS verified_views bigint CHECK (verified_views IS NULL OR verified_views >= 0),
  ADD COLUMN IF NOT EXISTS verified_likes bigint CHECK (verified_likes IS NULL OR verified_likes >= 0),
  ADD COLUMN IF NOT EXISTS verified_comments bigint CHECK (verified_comments IS NULL OR verified_comments >= 0),
  ADD COLUMN IF NOT EXISTS followers_gained bigint CHECK (followers_gained IS NULL OR followers_gained >= 0),
  ADD COLUMN IF NOT EXISTS metrics_measured_at date,
  ADD COLUMN IF NOT EXISTS metrics_verified_by text;

-- Sync existing featured videos into show_in_featured_works cleanly
UPDATE public.project_media
SET show_in_featured_works = true
WHERE featured = true AND media_type = 'video' AND show_in_featured_works = false;

-- Sync client_id from parent project where missing
UPDATE public.project_media pm
SET client_id = p.client_id
FROM public.projects p
WHERE pm.client_id IS NULL
  AND pm.project_id = p.id
  AND p.client_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_project_media_client_id
  ON public.project_media (client_id, status, display_order);

CREATE INDEX IF NOT EXISTS idx_project_media_featured_works
  ON public.project_media (show_in_featured_works, status, display_order);

-- Allow 'client' entity_type in admin_activity_logs
ALTER TABLE public.admin_activity_logs
  DROP CONSTRAINT IF EXISTS admin_activity_logs_entity_type_check;

ALTER TABLE public.admin_activity_logs
  ADD CONSTRAINT admin_activity_logs_entity_type_check
  CHECK (entity_type IN ('project', 'category', 'media', 'settings', 'client'));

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

# BETROVERSE — AGENCY SHOWCASE
## Phase 3: Database Architecture, Security & Supabase Setup Guide

---

## 1. Schema Overview & Entity Relationships

Migrations live in `supabase/migrations/`:
- `supabase/migrations/0001_initial_schema.sql`
- `supabase/migrations/0002_storage_portfolio_media.sql`

### Tables & Relationships
```text
auth.users (Supabase Auth)
  └── 1:1 ──► public.admin_profiles (user_id UNIQUE FK -> auth.users.id ON DELETE CASCADE)

public.categories
  └── 1:N ──► public.projects (category_id FK -> categories.id ON DELETE SET NULL)
                └── 1:N ──► public.project_media (project_id FK -> projects.id ON DELETE CASCADE)
```

### Column Summary

1. **`public.admin_profiles`**
   - `id` (`uuid`, PK), `user_id` (`uuid`, unique FK -> `auth.users`), `email` (`text`, unique), `role` (`'admin' | 'super_admin'`), `created_at`
   - Indexed on `user_id`.
2. **`public.categories`**
   - `id` (`uuid`, PK), `name`, `slug` (`unique`), `description`, `display_order`, `status` (`'active' | 'inactive'`), `created_at`
   - Indexed on `(status, display_order)`.
3. **`public.projects`**
   - `id` (`uuid`, PK), `title`, `slug` (`unique`), `description`, `client_name`, `category_id` (`uuid` FK -> `categories`), `project_type`, `thumbnail_url`, `featured` (`boolean`), `display_order`, `status` (`'draft' | 'published' | 'archived'`), `created_at`, `updated_at` (auto-updated by `trg_projects_updated_at`)
   - Indexed on `(status, display_order)`, `(featured, status, display_order)`, and `category_id`.
4. **`public.project_media`**
   - `id` (`uuid`, PK), `project_id` (`uuid` FK -> `projects`), `media_type` (`'image' | 'video'`), `media_url`, `thumbnail_url`, `embed_provider` (`'instagram_reel' | 'instagram_post' | 'youtube' | 'vimeo' | null`), `display_order`, plus image/embed metadata (`storage_path`, `mime_type`, `file_size`, `width`, `height`, `alt_text`, `caption`, `embed_id`, `metadata`), `created_at`
   - Indexed on `(project_id, display_order)`.
   - `chk_project_media_workflow` enforces:
     - `media_type = 'image'` cannot have a video `embed_provider`.
     - `media_type = 'video'` must specify an `embed_provider` and have `storage_path IS NULL` (no uploaded video files).

---

## 2. Security & Row Level Security (RLS)

- RLS is enabled on **all 4 tables** (`admin_profiles`, `categories`, `projects`, `project_media`).
- `public.is_admin()` (`SECURITY DEFINER`, `SET search_path = public`) checks whether `auth.uid()` matches an active row in `public.admin_profiles`.
- **Public (`anon` & non-admin `authenticated`)**:
  - `categories`: `SELECT` only where `status = 'active'`.
  - `projects`: `SELECT` only where `status = 'published'`.
  - `project_media`: `SELECT` only when parent project has `status = 'published'`.
  - `admin_profiles`: `SELECT` own row only; **zero** client-side `INSERT`, `UPDATE`, or `DELETE` policies exist so users cannot assign themselves admin privileges.
- **Admins (`public.is_admin() = true`)**:
  - Full `SELECT`, `INSERT`, `UPDATE`, `DELETE` on `categories`, `projects`, and `project_media`.
- **Storage Bucket (`portfolio-images`)**:
  - Public read for delivering published images.
  - Admin-only `INSERT`, `UPDATE`, `DELETE`.
  - Restricted to image MIME types (`jpeg`, `png`, `webp`, `avif`, `gif`, `svg+xml`) and 10 MB max per file. Video files are rejected at both application validation and Supabase Storage bucket levels.

---

## 3. Supabase Setup Instructions

### Step 1: Create Supabase Project & Configure Environment
1. Create a project in [Supabase Dashboard](https://supabase.com/dashboard).
2. Copy `.env.example` to `.env`:
   - `VITE_SUPABASE_URL` — Found under **Project Settings → API → Project URL**.
   - `VITE_SUPABASE_ANON_KEY` — Found under **Project Settings → API → Project API keys (`anon` / publishable key)**.
   - *(Optional)* `META_OEMBED_ACCESS_TOKEN` — Server-side only, if using Meta Graph oEmbed enrichment.
3. **Never** place `service_role` keys in `.env` variables prefixed with `VITE_` or in client code.

### Step 2: Apply SQL Migrations
Run both migration files in order inside **Supabase SQL Editor** (or via Supabase CLI `supabase db push`):
1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_storage_portfolio_media.sql`

### Step 3: Provision Your First Admin User
1. Create the user in **Supabase Dashboard → Authentication → Users** (e.g., `admin@betroverse.com`).
2. Copy their `user_id` (UUID) and insert their admin profile via **SQL Editor** (runs with privileged DB role):
   ```sql
   INSERT INTO public.admin_profiles (user_id, email, role)
   VALUES ('<AUTH_USER_UUID>', 'admin@betroverse.com', 'super_admin');
   ```
   Because `admin_profiles` has no client-side `INSERT`/`UPDATE` policies, this is the only way admin privileges can be granted.

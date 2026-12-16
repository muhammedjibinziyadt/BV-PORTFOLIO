# BETROVERSE — AGENCY SHOWCASE
## Phase 10: Database & Storage Security Report

---

## 1. Row Level Security (RLS) Matrix (`supabase/migrations/0001`–`0007`)

RLS is enabled on **all 6 application tables** (`admin_profiles`, `categories`, `projects`, `project_media`, `site_settings`, `admin_activity_logs`) and on `storage.objects`:

| Table | `anon` / Non-Admin `SELECT` | Client `INSERT / UPDATE / DELETE` | Admin (`public.is_admin()`) |
|---|---|---|---|
| `projects` | Only `status = 'published'` | Denied (`42501`) | Full CRUD |
| `categories` | Only `status = 'active'` | Denied (`42501`) | Full CRUD |
| `project_media` | Only `status = 'published'` AND parent project `status = 'published'` | Denied (`42501`) | Full CRUD |
| `site_settings` | Public read (`id = 'default'`) | Denied (`42501`) | Full CRUD |
| `admin_profiles` | Own row (`auth.uid() = user_id`) | **Denied for all clients** | `SELECT` only |
| `admin_activity_logs` | Denied (`false`) | Denied (`42501`) | `SELECT`, `INSERT` |

---

## 2. Relational Integrity & Constraints

- `projects.category_id` → `categories.id` (`ON DELETE SET NULL`), validated by `deleteCategory` relationship check before deleting assigned categories.
- `project_media.project_id` → `projects.id` (`ON DELETE CASCADE`).
- `project_media` workflow constraint (`chk_project_media_workflow`):
  - `media_type = 'image'` requires `embed_provider IS NULL`.
  - `media_type = 'video'` requires `embed_provider IS NOT NULL` and `storage_path IS NULL` (guarantees external video links never create Storage objects).
- `admin_profiles.user_id` → `auth.users(id)` (`ON DELETE CASCADE`, `UNIQUE`).

---

## 3. Supabase Storage Security (`portfolio-images`)

- **Public Read:** Allowed for `bucket_id = 'portfolio-images'` so published portfolio images load via CDN.
- **Admin-Only Writes:** `INSERT`, `UPDATE`, `DELETE` on `storage.objects` require `bucket_id = 'portfolio-images' AND public.is_admin()`.
- **MIME & Size Restrictions:**
  - Enforced both in `validateImageFile` (`src/lib/media/imageStorage.ts`) and in `storage.buckets` (`0002` + `0007`):
  - Max `10 MB` per file; restricted strictly to raster formats (`image/jpeg`, `image/png`, `image/webp`, `image/avif`, `image/gif`).
  - Video files (`video/*`), SVG files (`image/svg+xml`), and executable/script extensions are rejected.

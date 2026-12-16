# BETROVERSE — AGENCY SHOWCASE
## Phase 1: Database Schema, Admin CMS & Background Customization Analysis

---

## 1. Portfolio Detail Page — 8-Section Content Model

Every project detail page (`/portfolio/[slug]`) is composed of 8 modular, independently toggleable and reorderable sections:

| # | `section_key` | Managed Fields & Items | Optional / Hideable Elements |
|---|---|---|---|
| 1 | `header` | Logo (`media_id` / URL), Category badge, Project Title, Short Description | Category, Logo, Description, entire section |
| 2 | `info` | Client, Industry, Year, Date, plus unlimited custom key-value pairs | Every individual field (e.g., Year, Date, Industry) + entire section |
| 3 | `about` | Custom Heading, Brand Background text, Objectives (heading + text/list) | Objectives sub-block, entire section |
| 4 | `services` | Custom Heading + unlimited ordered Service items (`title`, `description`) | Individual service items + entire section |
| 5 | `overview` | Custom Heading + ordered blocks: Challenge, Strategy, Solution, Execution, Results (+ custom blocks) | Every individual overview block + entire section |
| 6 | `showcase` | Custom Heading + unlimited ordered media items (Uploaded Image, Uploaded Video, External Instagram Video/Reel) | Individual media items, captions + entire section |
| 7 | `results` | Custom Heading + unlimited ordered KPI items (`value_text`, `label`, `description`) | Individual metric items + entire section |
| 8 | `testimonial` | Custom Heading, Review/Quote text, Client Name, Designation, optional Avatar | Designation, Avatar, entire section |

---

## 2. Relational Database Schema (Supabase PostgreSQL)

Using normalized child tables for repeatable/reorderable items paired with typed `JSONB` for section-specific fields and background configurations gives strict referential integrity, clean ordering queries, and zero-downtime extensibility.

### 2.1 Core Tables

1. **`projects`**
   - `id` (`uuid`, PK, default `gen_random_uuid()`)
   - `slug` (`text`, `unique not null`) — immutable by default on edit unless explicitly updated with redirect/slug check
   - `title` (`text not null`)
   - `category` (`text`)
   - `short_description` (`text`)
   - `logo_url` (`text`)
   - `cover_image_url` (`text`)
   - `status` (`text check (status in ('draft', 'published')) default 'draft'`)
   - `display_order` (`integer not null default 0`)
   - `background_mode` (`text check (background_mode in ('default', 'full_page', 'per_section')) default 'default'`)
   - `page_background` (`jsonb not null default '{"type":"default"}'`)
   - `created_at` (`timestamptz default now()`)
   - `updated_at` (`timestamptz default now()`)

2. **`project_sections`** *(8 rows per project, seeded on project creation)*
   - `id` (`uuid`, PK)
   - `project_id` (`uuid`, FK -> `projects.id` `on delete cascade`)
   - `section_key` (`text not null` — `'header' | 'info' | 'about' | 'services' | 'overview' | 'showcase' | 'results' | 'testimonial'`)
   - `is_visible` (`boolean not null default true`)
   - `order_index` (`integer not null`)
   - `heading` (`text`)
   - `subheading` (`text`)
   - `content` (`jsonb not null default '{}'`) — holds section-specific structured fields:
     - `info`: `{ client: { value, visible }, industry: { value, visible }, year: { value, visible }, date: { value, visible }, custom_fields: [{ id, label, value, visible, order_index }] }`
     - `about`: `{ brand_background, objectives_heading, objectives, objectives_visible }`
     - `testimonial`: `{ quote, client_name, designation, avatar_url }`
   - `background_config` (`jsonb not null default '{"type":"default"}'`)
   - `updated_at` (`timestamptz default now()`)
   - **Constraint:** `unique (project_id, section_key)`

3. **`project_services`**
   - `id` (`uuid`, PK), `project_id` (`uuid`, FK cascade), `title` (`text not null`), `description` (`text`), `is_visible` (`boolean default true`), `order_index` (`integer not null default 0`)

4. **`project_overview_blocks`**
   - `id` (`uuid`, PK), `project_id` (`uuid`, FK cascade), `block_key` (`text not null` — e.g. `'challenge'`, `'strategy'`, `'solution'`, `'execution'`, `'results'`, or `'custom'`), `heading` (`text not null`), `body` (`text not null default ''`), `is_visible` (`boolean default true`), `order_index` (`integer not null default 0`)

5. **`project_showcase_items`**
   - `id` (`uuid`, PK), `project_id` (`uuid`, FK cascade)
   - `media_type` (`text check (media_type in ('image', 'video', 'instagram_reel', 'instagram_post')) not null`)
   - `media_url` (`text`) — Supabase Storage or external asset URL for uploaded images/videos
   - `thumbnail_url` (`text`) — poster frame for videos or optional custom cover for Instagram embeds
   - `instagram_url` (`text`) — canonical Instagram URL
   - `instagram_shortcode` (`text`) — validated shortcode (`^[A-Za-z0-9_-]+$`)
   - `caption` (`text`), `alt_text` (`text`)
   - `aspect_ratio` (`text default 'auto'` — `'auto' | '16:9' | '9:16' | '4:5' | '1:1'`)
   - `is_visible` (`boolean default true`)
   - `order_index` (`integer not null default 0`)
   - `metadata` (`jsonb not null default '{}'`)

6. **`project_metrics`** *(Results & Impact)*
   - `id` (`uuid`, PK), `project_id` (`uuid`, FK cascade), `value_text` (`text not null`), `label` (`text not null`), `description` (`text`), `is_visible` (`boolean default true`), `order_index` (`integer not null default 0`)

7. **`media_library`**
   - `id` (`uuid`, PK), `file_name` (`text not null`), `storage_path` (`text not null unique`), `public_url` (`text not null`), `mime_type` (`text not null`), `file_size` (`bigint`), `width` (`integer`), `height` (`integer`), `folder` (`text default 'general'`), `created_by` (`uuid`), `created_at` (`timestamptz default now()`)

8. **`admin_users`** *(or `app_metadata.role = 'admin'`)*
   - `user_id` (`uuid`, PK, FK -> `auth.users.id` `on delete cascade`), `email` (`text unique not null`), `role` (`text default 'admin'`), `created_at` (`timestamptz default now()`).

### 2.2 Row Level Security (RLS) Policy Matrix

Helper function: `public.is_admin()` (`SECURITY DEFINER`, `SET search_path = public`) checks `EXISTS (SELECT 1 FROM public.admin_users WHERE user_id = auth.uid())`.

| Table | Public (`anon` / non-admin) | Admin (`is_admin() = true`) |
|---|---|---|
| `projects` | `SELECT` where `status = 'published'` | Full CRUD |
| `project_sections` | `SELECT` where parent project `status = 'published'` AND `is_visible = true` | Full CRUD |
| `project_services`, `project_overview_blocks`, `project_showcase_items`, `project_metrics` | `SELECT` where parent project `status = 'published'` AND `is_visible = true` | Full CRUD |
| `media_library` | `SELECT` (public assets) | Full CRUD |
| `admin_users` | No access (`false`) | `SELECT` own row |

Storage bucket **`portfolio-media`**:
- Public `SELECT` for rendering published showcase/background assets.
- Authenticated `INSERT / UPDATE / DELETE` restricted to `public.is_admin()`.

---

## 3. Background Customization Engine

### 3.1 `BackgroundConfig` Schema (Shared by Page & Section Modes)

```ts
type BackgroundConfig = {
  type: 'default' | 'solid' | 'gradient' | 'image';
  solidColor?: string; // hex / rgba
  gradient?: {
    angle: number; // 0..360
    stops: Array<{ color: string; position: number }>; // 0..100%
  };
  image?: {
    url: string;
    mediaId?: string;
    opacity: number; // 0..1
    position: 'center' | 'top' | 'bottom' | 'left' | 'right';
    size: 'cover' | 'contain' | 'auto';
    repeat: 'no-repeat' | 'repeat' | 'repeat-x' | 'repeat-y';
    behavior: 'scroll' | 'fixed'; // fixed handled safely on mobile via fallback
  };
  overlay?: {
    enabled: boolean;
    color: string; // e.g. '#000000'
    opacity: number; // 0..1
  };
};
```

### 3.2 Two Independent Application Modes

1. **Mode A — `full_page`**:
   - Applies `projects.page_background` to the outer wrapper of `/portfolio/[slug]` only.
   - Section containers remain transparent so the unified background spans the full project page cleanly.
2. **Mode B — `per_section`**:
   - Each of the 8 sections (`header`, `info`, `about`, `services`, `overview`, `showcase`, `results`, `testimonial`) reads its own `project_sections.background_config`.
   - Any section set to `type: 'default'` inherits the website's base background cleanly.
3. **Mode C — `default`**:
   - Restores the website's default background across the entire project page without erasing saved custom configs (or optionally clears them on "Restore Default").

### 3.3 Cross-Device Rendering & Readability Rules
- Background layers are rendered using isolated absolute/layered elements (`z-0` background image with configurable opacity, `z-1` overlay scrim with configurable color & darkness, `z-10` content) rather than mutating parent text opacity.
- `behavior: 'fixed'` uses CSS sticky/fixed layer fallbacks on touch viewports (iOS/Android Safari) where `background-attachment: fixed` breaks scaling.
- Scoped strictly to `/portfolio/[slug]` — homepage, portfolio listing cards, and other projects are completely isolated.

---

## 4. Admin Dashboard Functional Blueprint

1. **Admin Auth & Guard (`/admin/login`)**:
   - Supabase Auth email/password sign-in, session check in `middleware.ts`, non-admin accounts rejected cleanly.
2. **Project Manager (`/admin`)**:
   - List all projects, search/filter by status, reorder portfolio listing order, create new project (auto-seeds the 8 default `project_sections` rows), toggle Draft/Published, launch Editor or Live Preview.
3. **Dynamic Project Detail Editor (`/admin/projects/[id]`)**:
   - **Section Navigator**: Lists all 8 sections with Show/Hide toggle, drag-and-drop reorder handle, and active indicator.
   - **Dynamic Content Forms**:
     - Unlimited custom items for Services, Overview blocks, Showcase media, and Results/Metrics.
     - Optional field visibility toggles in Project Info (Client, Industry, Year, Date + custom fields).
     - Live word/character friendly inputs without hardcoded text lock-in.
   - **Media Library Modal**:
     - Upload new images/logos/backgrounds directly to Supabase Storage (`portfolio-media`) and register in `media_library`, OR select previously uploaded assets.
   - **Background Customizer Panel**:
     - Toggle between `Default`, `Full Project Page`, and `Individual Section` mode.
     - Image upload / Media Library picker, solid color picker, multi-stop gradient editor, image opacity slider, position/size/repeat/behavior selectors, dark overlay toggle + color + darkness slider, live readability preview card, and **Restore Default** action.
   - **Save & Preview Controls**:
     - Unsaved-changes guard, live preview modal/pane, "Save Draft", "Publish Changes" (triggers on-demand Next.js revalidation).

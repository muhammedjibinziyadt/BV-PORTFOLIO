# BETROVERSE — AGENCY SHOWCASE
## Phase 9: SEO Implementation Guide

---

## 1. Architecture & Metadata Pipeline

All public SEO metadata is generated server-side and hydrated cleanly through TanStack Start's `head()` loader integration (`src/lib/seo/metadata.ts`):

- **Base URL Resolution (`getSiteBaseUrl`)**:
  - Reads `VITE_SITE_URL`, falls back to `VERCEL_URL` (`https://...`), request origin (`new URL(request.url).origin`), or `http://localhost:3000`.
- **Canonical URLs & Social Sharing (`buildPageHead`)**:
  - Generates `<title>`, `<meta name="description">`, `<link rel="canonical">`, `robots` directives (`index, follow` publicly; `noindex, nofollow` on `/admin/*` and draft `?preview=true` views), Open Graph (`og:type`, `og:title`, `og:description`, `og:url`, `og:site_name`, `og:image`), and Twitter Cards (`twitter:card`, `twitter:title`, `twitter:description`, `twitter:image`).

---

## 2. Dynamic Public Route SEO

| Route | Title Strategy | Structured Data (`JSON-LD`) | Index Policy |
|---|---|---|---|
| `/` | `site_settings.site_title` | `Organization` + `WebSite` (with `SearchAction`) | `index, follow` |
| `/portfolio` | `Portfolio — {brand_name}` | `CollectionPage` + `ItemList` of published works | `index, follow` |
| `/portfolio/$slug` | `project.seo_title` or `{project.title} — {brand_name}` | `CreativeWork` (`headline`, `description`, `datePublished`, `dateModified`, `creator`, `genre`, `image`) | `index, follow` (`noindex, nofollow` during admin draft preview) |
| `/admin/*` | Section title (`Betroverse Admin`) | None | `noindex, nofollow` |

---

## 3. Per-Project Database SEO Fields

Migration `supabase/migrations/0006_project_seo_fields.sql` adds non-destructive optional overrides on `public.projects`:
- `seo_title` (`text`, max 120 chars in Admin validation)
- `seo_description` (`text`, max 320 chars; truncated cleanly to 160 chars for snippets)
- `og_image_url` (`text`, validated URL; falls back to `thumbnail_url` or lead gallery image)

Admins manage these directly inside `/admin/projects/$id` under **SEO & Social Sharing**.

---

## 4. Dynamic `sitemap.xml` and `robots.txt`

Implemented via TanStack Start Server Routes:
- **`/robots.txt`** (`src/routes/robots[.]txt.ts`):
  - Allows `/`, `/portfolio`, `/portfolio/*`
  - Disallows `/admin`, `/admin/*`
  - Declares `Sitemap: {origin}/sitemap.xml`
- **`/sitemap.xml`** (`src/routes/sitemap[.]xml.ts`):
  - Emits `/`, `/portfolio`, active category discovery URLs (`/portfolio?category=...`), and every published `/portfolio/{slug}` with `lastmod` and priority (`0.9` featured, `0.8` standard).
  - Sets `Cache-Control: public, max-age=300, s-maxage=3600`.

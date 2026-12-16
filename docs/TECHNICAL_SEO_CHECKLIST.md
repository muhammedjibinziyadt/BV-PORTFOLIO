# BETROVERSE — AGENCY SHOWCASE
## Phase 9: Technical SEO & Accessibility Checklist

- [x] **Dynamic Page Titles:** Root, Home (`site_settings.site_title`), Portfolio, and Project Detail (`seo_title` fallback).
- [x] **Meta Descriptions:** Dynamic per-page and per-project (`seo_description` / `description`, truncated <= 160 chars).
- [x] **Canonical URLs:** `<link rel="canonical">` generated for `/`, `/portfolio`, and `/portfolio/$slug`.
- [x] **Open Graph & Twitter Cards:** `og:type`, `og:title`, `og:description`, `og:url`, `og:site_name`, `og:image`, `twitter:card`, `twitter:title`, `twitter:description`, `twitter:image`.
- [x] **Structured Data (`JSON-LD`):** `Organization` + `WebSite` (`/`), `CollectionPage` (`/portfolio`), `CreativeWork` (`/portfolio/$slug`).
- [x] **XML Sitemap (`/sitemap.xml`):** Dynamic TanStack Start server route including published projects & active categories.
- [x] **Robots.txt (`/robots.txt`):** Allows public showcase, disallows `/admin/*`, links to `/sitemap.xml`.
- [x] **Admin & Draft Exclusion:** `noindex, nofollow` applied to all `/admin/*` routes and `?preview=true` draft previews.
- [x] **Heading Hierarchy & Landmarks:** Single `<h1>` per page, `<header>`, `<nav>`, `<main id="main-content">`, `<footer>`, skip-to-content link.
- [x] **Image & Video Optimization:** `<ResponsiveImage>` lazy loading + `fetchPriority="high"` LCP + facade-first lazy video embeds.
- [ ] **Production Domain & Live Supabase Verification:** Set `VITE_SITE_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` in production environment, apply migrations `0001`–`0006`, and run Lighthouse / PageSpeed Insights against the deployed URL.

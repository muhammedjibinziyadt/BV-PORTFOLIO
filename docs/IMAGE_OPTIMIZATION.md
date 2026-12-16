# BETROVERSE — AGENCY SHOWCASE
## Phase 9: Image Optimization Architecture

---

## 1. Storage & Delivery Pipeline

1. **Image-Only Supabase Storage (`portfolio-images` bucket)**:
   - Accepts `image/jpeg`, `image/png`, `image/webp`, `image/avif`, `image/gif`, `image/svg+xml` up to `10 MB` per file.
   - Sets long-lived immutable cache headers (`cacheControl: '31536000'`) on upload.
2. **URL Transformation & Responsive `srcSet` (`src/lib/media/imageStorage.ts`)**:
   - `getOptimizedImageUrl(publicUrl, options)` supports width, height, quality, resize mode, and format overrides when `useSupabaseTransform` is enabled on Supabase `/storage/v1/object/public/` URLs, while passing through standard public/SVG URLs safely without broken URLs on free-tier Supabase projects.
   - `getResponsiveImageSrcSet(publicUrl, [480, 800, 1200, 1600])` generates multi-width responsive candidate lists paired with viewport `sizes`.

---

## 2. `<ResponsiveImage />` Component (`src/components/portfolio/ResponsiveImage.tsx`)

Used across Home, Portfolio Gallery, Fanned Deck, Featured Banner, Hanging Flip Cards, Spotlight Mosaic, and Project Detail pages:

- **LCP Prioritization (`priority = true`)**: Sets `loading="eager"`, `decoding="sync"`, and `fetchPriority="high"` on the hero/cover LCP image (`ProjectDetailPage` hero cover, center Hero Deck card, first Portfolio gallery item).
- **Below-the-Fold Lazy Loading (`priority = false`)**: Sets `loading="lazy"` and `decoding="async"` to keep initial paint fast.
- **Zero Layout Shift (CLS)**: Accepts explicit `width` and `height` attributes alongside locked `aspect-[...]` wrappers (`aspect-[4/5]`, `aspect-[16/10]`, `aspect-[4/3]`).
- **Accessible Alt Text**: Always enforces descriptive `alt` text with project title fallbacks when `alt_text` is blank.

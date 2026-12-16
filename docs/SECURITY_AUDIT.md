# BETROVERSE — AGENCY SHOWCASE
## Phase 10: Security Audit Report

**Audit Scope:** Full-stack TanStack Start + React 19 + Supabase codebase (`src/` and `supabase/migrations/0001`–`0007`), Storage policies, CSP, URL/input validation, and runtime verification.

---

## 1. Executive Summary

- **Service-Role Exposure:** Verified `0` occurrences of `service_role`, `SUPABASE_SERVICE`, `dangerouslySetInnerHTML`, `innerHTML`, or `eval(` across `src/` and `supabase/`.
- **Critical / High Vulnerabilities Found & Fixed:** `2` High, `3` Medium, `1` Low — all remediated prior to phase sign-off.
- **Remaining Risks:** Live PostgreSQL / Supabase Auth / Storage penetration tests against your remote Supabase project remain pending until `.env` credentials are configured and migrations `0001`–`0007` are applied.

---

## 2. Findings & Remediations

| ID | Severity | Finding | Fix Implemented |
|---|---|---|---|
| **SEC-01** | **High** | SVG files (`image/svg+xml`) were permitted in `ALLOWED_IMAGE_MIME_TYPES` and Storage bucket `portfolio-images`, creating a Stored XSS vector if an uploaded SVG contained `<script>` or `onload=`. | Removed `image/svg+xml` from `src/lib/media/imageStorage.ts` and blocked `.svg`/`.svgz`/`.html`/`.js`/`.php`/`.exe`/`.sh` extensions; added `supabase/migrations/0007_security_hardening.sql` restricting `portfolio-images` to raster formats (`jpeg`, `png`, `webp`, `avif`, `gif`). |
| **SEC-02** | **High** | Zod's built-in `.url()` validator accepts `javascript:`, `data:`, and `ftp:` URIs (potential `<a href>` / `<img src>` XSS vectors in `thumbnail_url`, `og_image_url`, `social_links`, and `media_url`). | Created `safeHttpUrlSchema` in `src/lib/schemas/url.ts` enforcing `https://` or `http://` and rejecting `<` / `>`; applied across `project.ts`, `media.ts`, and `settings.ts`. |
| **SEC-03** | **Medium** | `adminPreviewVideoEmbedFn` in `src/lib/server/admin.functions.ts` did not call `requireAdmin(supabase)` before parsing preview URLs. | Added `createSupabaseServerClient()` + `await requireAdmin(supabase)` inside `adminPreviewVideoEmbedFn`. |
| **SEC-04** | **Medium** | `buildPageHead` in `src/lib/seo/metadata.ts` serialized JSON-LD without escaping `<`, which could allow `</script>` breakout if untrusted data entered metadata. | Escaped `<` as `\u003c` in `JSON.stringify(input.jsonLd)`. |
| **SEC-05** | **Medium** | Service methods (`getProjectById`, `updateProject`, `deleteProject`, `updateCategory`, `deleteCategory`, `replaceProjectImageMedia`, `updateProjectMedia`, `deleteProjectMedia`) accepted unvalidated `id` strings directly. | Added `uuidSchema` validation inside all service CRUD methods to fail fast with `400 VALIDATION_ERROR`. |
| **SEC-06** | **Low** | `public.handle_updated_at()` trigger function lacked explicit `SET search_path = public`; search sanitizer allowed `.` / `'` / `"` characters. | Hardened `handle_updated_at()` in `0007_security_hardening.sql`; tightened `.or()` search character sanitization in `projects.service.ts`. |

---

## 3. Content Security Policy & Embed Hardening

- Root CSP meta in `src/routes/__root.tsx`:
  - `frame-src 'self' https://www.instagram.com https://www.youtube-nocookie.com https://www.youtube.com https://player.vimeo.com`
  - `object-src 'none'`
  - `base-uri 'self'`
- Arbitrary `<iframe>`, `<script>`, and `<blockquote>` inputs are rejected in `parseVideoEmbedUrl` (`src/lib/media/videoEmbed.ts`).
- External video scripts (`https://www.instagram.com/embed.js`) load strictly on demand when activated by a visitor.

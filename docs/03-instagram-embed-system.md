# BETROVERSE — AGENCY SHOWCASE
## Phase 1: External Instagram Video Embedding System Plan

---

## 1. Objectives & Constraints

- **Goal:** Allow administrators to embed external Instagram Reels, video posts, and IGTV/video URLs directly inside a project's **Creative Showcase** section without hosting heavy Instagram video files in Supabase Storage.
- **Reliability:** Do not depend on fragile HTML scraping or short-lived `cdninstagram.com` video URLs that expire or trigger anti-bot blocks.
- **Security:** Never inject raw untrusted HTML (`dangerouslySetInnerHTML`); enforce strict domain and shortcode validation.
- **Performance:** Prevent multiple embedded iframes from blocking initial page paint or hurting mobile scrolling.

---

## 2. Supported Instagram URL Formats & Normalization

The URL parser (`src/lib/instagram/parseInstagramUrl.ts`) will accept and normalize all common share formats:

- `https://www.instagram.com/reel/<shortcode>/`
- `https://www.instagram.com/reels/<shortcode>/`
- `https://www.instagram.com/p/<shortcode>/`
- `https://www.instagram.com/tv/<shortcode>/`
- `https://www.instagram.com/<username>/reel/<shortcode>/`
- `https://www.instagram.com/<username>/p/<shortcode>/`
- `https://instagr.am/p/<shortcode>/`

### Normalization Pipeline
1. **Strict Host Allowlist:** Only `instagram.com`, `www.instagram.com`, `m.instagram.com`, `instagr.am`, `www.instagr.am` over `https:`.
2. **Regex Path Extraction:** Extracts `kind` (`reel` | `p` | `tv`) and `shortcode` validated against `^[A-Za-z0-9_-]{5,32}$`.
3. **Strip Tracking Params:** Removes `?igsh=...`, `?utm_source=...`, etc.
4. **Canonical Outputs:**
   - `canonicalUrl`: `https://www.instagram.com/{kind}/{shortcode}/`
   - `embedUrl`: `https://www.instagram.com/{kind}/{shortcode}/embed/` (or `/embed/captioned/` if caption display is toggled)
   - `mediaType`: `'instagram_reel'` (default aspect `9:16`) or `'instagram_post'` (default aspect `4:5` / `1:1`, configurable by admin).

---

## 3. Metadata Enrichment Strategy (Token-Optional Hybrid)

Instagram's official oEmbed endpoint requires a Meta App + `oEmbed Read` token. To guarantee the CMS works out-of-the-box **with or without** a Meta App token, we use a two-tier resolver at `POST /api/admin/instagram/resolve`:

### Tier 1 — Immediate Deterministic Resolution (Always Available, Zero External Dependencies)
- Validates & normalizes the pasted URL.
- Extracts `shortcode`, `mediaType`, `canonicalUrl`, `embedUrl`, and suggested `aspectRatio` (`9:16` for Reels, `4:5` for Posts).
- Renders a live preview immediately in the Admin Creative Showcase panel.

### Tier 2 — Optional Meta Graph API oEmbed Enrichment
- Triggered only if `META_OEMBED_ACCESS_TOKEN` is present in server environment variables.
- Calls `https://graph.facebook.com/v21.0/instagram_oembed?url=...` on the server.
- Extracts `thumbnail_url`, `author_name`, and dimensions if available; caches metadata in `project_showcase_items.metadata`.
- **Graceful Degradation:** If the token is missing, expired, or rate-limited, Tier 1 still succeeds and admins can optionally assign a custom cover thumbnail from the Media Library.

---

## 4. Public Showcase Rendering Architecture

### 4.1 Responsive Embed Container
- Wraps the embed in a responsive aspect-ratio frame (`9:16`, `4:5`, `1:1`, or `16:9` configured per showcase item) so layouts never shift (`CLS = 0`).
- Applies consistent rounded corners / framing matching the upcoming Phase 2 UI design tokens.

### 4.2 Two Display Modes (Configurable per Item or Default)
1. **Direct Lazy Iframe Mode (Default when no custom poster is uploaded):**
   - Renders `<iframe src={embedUrl} loading="lazy" allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share" referrerPolicy="strict-origin-when-cross-origin" />`.
   - Includes a subtle fallback link (`"View on Instagram ↗"`) beneath/within the card in case the visitor's browser or network blocks third-party social iframes.
2. **Thumbnail Facade / Click-to-Play Mode (Optional when admin attaches a custom poster thumbnail):**
   - Renders the lightweight poster image (`thumbnail_url`) with a clean Play button overlay on initial load.
   - Clicking mounts the Instagram `<iframe>` in place — ideal for pages with 4+ Reels to keep mobile load times fast.

### 4.3 Showcase Ordering & Mixed Media Support
- In `project_showcase_items`, Instagram embeds share the exact same `order_index` and `is_visible` pipeline as uploaded images and uploaded videos.
- Admins can freely interleave images, uploaded videos, and Instagram Reels, reorder them via drag-and-drop, toggle captions, or hide/delete individual items.

---

## 5. Failure Modes & Mitigations

| Risk / Edge Case | Mitigation |
|---|---|
| Invalid or private/deleted Instagram URL | Client + server URL format validation; clear admin preview indicator + external link check warning. |
| Browser privacy blocker / Incognito blocks `instagram.com` iframe | Provide clean fallback card / direct `"Open on Instagram"` link rather than broken empty box. |
| Multiple Reels slow down mobile page load | `loading="lazy"` on iframes + optional custom thumbnail facade mode. |
| Mobile viewport clipping on 9:16 Reels | Responsive `aspect-[9/16]` wrapper with `max-w-full` and constrained max-height on desktop/tablet. |
| XSS via embed HTML | Never store or render raw third-party `<script>` tags via `dangerouslySetInnerHTML`; construct `embedUrl` strictly from validated `kind` + `shortcode`. |

# BETROVERSE — AGENCY SHOWCASE
## Phase 9: Performance & Core Web Vitals Report

> Measured locally against `VITE v8.4.4` / TanStack Start on `http://localhost:3000/` using Headless Chrome CDP (`1440x900` Desktop & `390x844` Mobile) and `vite build` production bundle output.

---

## 1. Production Bundle Measurements (`npm run build`)

| Bundle Asset | Raw Size | Gzip Size | Notes |
|---|---|---|---|
| `dist/client/assets/app-*.css` | `62.99 kB` | `10.59 kB` | Single Tailwind CSS v4 bundle |
| `dist/client/assets/index-*.js` | `459.46 kB` | `145.47 kB` | Core React 19 + TanStack Router entry |
| `dist/client/assets/portfolio-*.js` | `13.84 kB` | `4.19 kB` | Route-split Portfolio discovery chunk |
| `dist/client/assets/_slug-*.js` | `8.48 kB` | `2.50 kB` | Route-split Project Detail chunk |
| `dist/client/assets/VideoEmbedPlayer-*.js` | `7.28 kB` | `2.70 kB` | Facade-first video player chunk |
| `dist/client/assets/ResponsiveImage-*.js` | `11.25 kB` | `3.24 kB` | Shared responsive image wrapper |
| `dist/server/server.js` | `106.17 kB` | `27.67 kB` | SSR server entry |

---

## 2. Measured Browser Web Vitals (Headless Chrome CDP on `localhost:3000`)

| Viewport | Route | TTFB | FCP | LCP | CLS | Horizontal Overflow | Console / JS Errors |
|---|---|---|---|---|---|---|---|
| Desktop (`1440x900`) | `/` | `251 ms` | — | — | `0` | `false` (`1425 <= 1440`) | `0` |
| Desktop (`1440x900`) | `/portfolio` | `122 ms` | `164 ms` | `164 ms` | `0.0035` | `false` (`1425 <= 1440`) | `0` |
| Desktop (`1440x900`) | `/admin/login` | `24 ms` | `60 ms` | `60 ms` | `0` | `false` (`1440 <= 1440`) | `0` |
| Mobile (`390x844`) | `/` | `27 ms` | `64 ms` | `64 ms` | `0` | `false` (`390 <= 390`) | `0` |
| Mobile (`390x844`) | `/portfolio` | `17 ms` | `64 ms` | `64 ms` | `0` | `false` (`390 <= 390`) | `0` |

> **Threshold Comparison:** Observed local `LCP` (`64–164 ms`) and `CLS` (`0–0.0035`) are well within Google's good thresholds (`LCP <= 2500 ms`, `CLS <= 0.1`). Live production Lighthouse / PageSpeed Insights with real Supabase CDN images and network throttling should be run once `.env` and production hosting are connected.

---

## 3. Optimizations Applied

1. **Router Caching & Preloading (`src/router.tsx`)**:
   - `defaultPreload: 'intent'`, `defaultStaleTime: 30_000`, `defaultPreloadStaleTime: 30_000`.
2. **Facade-First Video Embeds (`src/components/portfolio/VideoEmbedPlayer.tsx`)**:
   - Zero third-party `<iframe>` elements or `instagram.com/embed.js` scripts load on initial page paint.
   - `embed.js` loads dynamically on demand and processes only the activated container.
3. **Database Query Efficiency**:
   - Portfolio discovery fetches `PORTFOLIO_PAGE_SIZE = 9` records per request with indexed filtering (`0005_portfolio_discovery_indexes.sql`) and incremental Load More.
4. **Font Loading (`src/routes/__root.tsx`)**:
   - `preconnect` hints + Google Fonts `display=swap` prevent render-blocking invisible text.
5. **Accessibility & Motion (`src/styles/app.css`, `SiteHeader.tsx`)**:
   - Skip-to-content link, `:focus-visible` indicator ring, WCAG AA contrast (`#52525b` muted ink), and `@media (prefers-reduced-motion: reduce)` handling.

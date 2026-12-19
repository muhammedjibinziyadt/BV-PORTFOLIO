# BETROVERSE — AGENCY SHOWCASE
## Phase 1: Project Architecture & Technical Stack

> **Status:** Phase 1 Planning (Awaiting Approval)  
> **Workspace:** `D:\editing\coding\BV  PORTFOLIO` (Standalone project — zero dependency on any external/legacy codebase)  
> **UI/Visual Layer:** Intentionally deferred until design reference screenshots are provided in a later phase.

---

## 1. Architectural Principles

1. **Strict Separation of Data, CMS Logic, and Presentation**
   - All domain types, Zod validation schemas, MongoDB queries, and Instagram embed parsers are cleanly isolated from React UI components.
   - Public components consume normalized, typed view-models so visual redesigns or layout matching require zero database or API rewrites.
2. **Independent Per-Project Customization**
   - Every portfolio project owns independent section content, item ordering, visibility flags, and background settings.
   - Modifying one project never mutates global theme defaults or sibling projects.
3. **Admin Authorization & Session Security**
   - Every admin mutation verifies the signed `bv_admin_session` HTTP-only cookie and `admin_profiles` role (`admin` / `super_admin`) on the server.
   - Database credentials (`MONGODB_URI`, `AUTH_SECRET`) are strictly server-only and never exposed to client bundles.
4. **Zero-Gap Conditional Rendering**
   - Any section or optional field marked hidden (`is_visible = false`) or left empty is excluded from the public DOM tree so no empty spacing, orphaned borders, or blank containers render.

---

## 2. Recommended Tech Stack

| Layer | Technology | Rationale |
|---|---|---|
| **Framework** | Next.js (App Router, TypeScript) | Server Components & ISR for fast public showcase SEO; Route Handlers / Server Actions for CMS mutations; built-in `revalidatePath` sync. |
| **Database & Auth** | MongoDB Atlas + GridFS + Signed Cookies | Flexible collections with indexes, GridFS streaming for MP4/images, and HMAC-SHA256 + `scrypt` admin auth. |
| **Validation** | Zod | Single source of truth for runtime validation in Admin forms, API routes, and DB JSONB payloads. |
| **Styling (Phase 2+)** | Tailwind CSS + CSS Variables | Token-ready styling layer that can match incoming reference screenshots precisely without lock-in. |
| **Drag & Drop (Phase 2+)** | `@dnd-kit/core` & `@dnd-kit/sortable` (with keyboard up/down fallback) | Accessible, smooth reordering for sections, services, overview blocks, showcase media, and metrics. |

> **Note on Dependencies:** No packages will be installed until Phase 1 is approved and scaffolding begins.

---

## 3. Proposed Repository Structure

```text
BV  PORTFOLIO/
├── docs/
│   ├── 01-architecture.md              # System architecture & stack
│   ├── 02-database-and-cms.md          # MongoDB collections, Auth & Admin CMS architecture
│   └── 03-instagram-embed-system.md    # External Instagram video embedding architecture
│   ├── 04-mongodb-backend-setup.md     # MongoDB Atlas, GridFS & Session Auth guide
├── src/
│   ├── app/
│   │   ├── (public)/                   # Public Agency Showcase routes
│   │   │   ├── page.tsx                # Agency homepage
│   │   │   └── portfolio/
│   │   │       ├── page.tsx            # Portfolio listing
│   │   │       └── [slug]/page.tsx     # Dynamic Project Detail Page
│   │   ├── admin/                      # Protected Admin CMS routes
│   │   │   ├── login/page.tsx          # Admin sign-in
│   │   │   ├── page.tsx                # Dashboard & project list
│   │   │   ├── media/page.tsx          # Media Library manager
│   │   │   └── projects/[id]/page.tsx  # Full 8-section CMS + Background Customizer
│   │   └── api/
│   │       ├── admin/                  # Authenticated CMS endpoints (projects, media, Instagram resolver)
│   │       └── revalidate/route.ts     # On-demand ISR cache invalidation
│   ├── components/
│   │   ├── public/                     # Public showcase & 8-section detail renderers (Phase 2+)
│   │   ├── admin/                      # Modular CMS editors, drag-drop lists, previewers (Phase 2+)
│   │   └── media/                      # Media picker & Instagram embed player
│   ├── lib/
│   │   ├── mongodb/                    # client.ts, env.ts, auth.ts, gridfs.ts, seed.ts
│   │   ├── schemas/                    # Zod schemas (project, sections, background, instagram)
│   │   ├── services/                   # Data access & CMS mutation helpers
│   │   ├── background/                 # CSS style & overlay computation helpers
│   │   └── instagram/                  # URL parser, validator, embed builder, oEmbed adapter
│   └── types/                          # Inferred TypeScript domain & DB types
├── middleware.ts                       # Session refresh & /admin route guard
├── .env.example                        # Required environment variables (no secrets)
└── package.json
```

---

## 4. Data Flow & Live Synchronization

```text
Admin Editor (/admin/projects/[id])
  │
  ├─► Zod Client & Server Validation
  │
  ├─► Authenticated MongoDB Mutation (requireAdmin() enforces session + role)
  │
  ├─► Next.js On-Demand Revalidation:
  │     revalidatePath('/portfolio')
  │     revalidatePath('/portfolio/[slug]')
  │
  └─► Public Route (/portfolio/[slug])
        ├─ Reads published project + visible sections/items (sorted by order_index)
        ├─ Resolves BackgroundConfig (Default | Full Page | Per-Section)
        └─ Renders only visible sections & non-empty fields
```

### Draft & Preview Flow
- Projects support `status: 'draft' | 'published'`.
- While editing, admins can:
  1. **Live Client Preview** inside the editor (instant feedback on text, order, visibility, and background changes before saving).
  2. **Authenticated Draft Preview Route** (`/portfolio/[slug]?preview=true`) verified server-side via the admin's signed session cookie so unpublished drafts or staged edits can be inspected in full-page context without exposing them publicly.

---

## 5. Environment & Runtime Baseline

Verified in current workspace environment:
- **Node.js:** `v20.18.0`
- **npm:** `10.8.2`
- **Git:** `2.55.0.windows.2`
- **Workspace Status:** Clean empty directory (`D:\editing\coding\BV  PORTFOLIO`)

Environment variables (`.env.example`):
- `NEXT_PUBLIC_SITE_URL`
- `MONGODB_URI`
- `MONGODB_DB_NAME`
- `AUTH_SECRET`
- `META_OEMBED_ACCESS_TOKEN` *(optional — enhances Instagram metadata resolution when configured; system operates cleanly without it)*

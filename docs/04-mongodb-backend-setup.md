# BETROVERSE — AGENCY SHOWCASE
## MongoDB Atlas & GridFS Backend Setup Guide

---

## 1. Architecture Overview

- **Database:** MongoDB Atlas (collections: `admin_profiles`, `admin_activity_logs`, `site_settings`, `clients`, `categories`, `projects`, `project_media`, `hero_videos`, `upload_chunks`)
- **Media Storage:** MongoDB GridFS buckets (`portfolio-images` and `hero-videos`), streamed via `/api/files/[bucket]/[...path]` with HTTP `Range` (`206 Partial Content`) support and uploaded in 2 MB chunks via `/api/admin/upload`.
- **Admin Authentication:** Salted `scrypt` password hashes stored in `admin_profiles` + HMAC-SHA256 signed HTTP-only cookie (`bv_admin_session`).
- **Auto-Seeding:** On first connection, `ensureMongoIndexesAndSeed(db)` creates all indexes and seeds the default `BV-PORTFOLIO` super-admin, `site_settings`, 8 categories, and 14 core Betroverse clients.

---

## 2. Environment Variables

Configure `.env.local` locally and **Project Settings → Environment Variables** in Vercel:

- `NEXT_PUBLIC_SITE_URL` — Public site URL (e.g. `https://betroverse.com` or `http://localhost:3000`)
- `MONGODB_URI` — MongoDB Atlas `mongodb+srv://...` connection string
- `MONGODB_DB_NAME` — Database name (defaults to `betroverse`)
- `AUTH_SECRET` — Random 32+ character signing secret for admin session cookies
- `META_OEMBED_ACCESS_TOKEN` — Optional server-side token for Instagram oEmbed metadata enrichment

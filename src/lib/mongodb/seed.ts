import crypto from 'node:crypto'
import type { Db } from 'mongodb'
import type {
  Category,
  Client,
  HeroVideo,
  Project,
  ProjectMedia,
  SiteSettings,
} from '@/types/database'
import { hashPassword } from './auth'

const DEFAULT_ADMIN_EMAIL =
  process.env.DEFAULT_ADMIN_EMAIL?.trim().toLowerCase() ||
  'bv-portfolio@betroverse.com'
const DEFAULT_ADMIN_PASSWORD =
  process.env.DEFAULT_ADMIN_PASSWORD?.trim() || 'BV-PORTFOLIO123'

const SEED_CLIENTS: Array<
  Omit<Client, 'id' | 'created_at' | 'updated_at'>
> = [
  {
    name: 'Nahdi Mandi',
    slug: 'nahdi-mandi',
    logo_url: null,
    short_description:
      'Hospitality campaigns, social media creatives, posters, and viral video reels.',
    industry: 'Hospitality & Dining',
    work_categories: ['Social Media', 'Posters', 'Video Production'],
    featured: false,
    display_order: 1,
    status: 'active',
  },
  {
    name: 'Soofi Mandi',
    slug: 'soofi-mandi',
    logo_url: null,
    short_description:
      'Brand storytelling, campaign posters, and high-retention culinary reels.',
    industry: 'Hospitality & Dining',
    work_categories: ['Branding', 'Posters', 'Motion Graphics'],
    featured: false,
    display_order: 2,
    status: 'active',
  },
  {
    name: 'Club Shawaya',
    slug: 'club-shawaya',
    logo_url: null,
    short_description:
      'Promotional creatives, menu campaigns, and digital video showcases.',
    industry: 'Hospitality & Dining',
    work_categories: ['Campaigns', 'Graphic Design', 'Video Production'],
    featured: false,
    display_order: 3,
    status: 'active',
  },
  {
    name: 'MyLaban',
    slug: 'mylaban',
    logo_url: null,
    short_description:
      'Product launch visuals, social media campaigns, and short-form video direction.',
    industry: 'Beverage & Dessert',
    work_categories: ['Branding', 'Social Media', 'Video Production'],
    featured: false,
    display_order: 4,
    status: 'active',
  },
  {
    name: 'Halwiyath',
    slug: 'halwiyath',
    logo_url: null,
    short_description:
      'Artisanal visual direction, packaging posters, and promotional reels.',
    industry: 'Confectionery & Sweets',
    work_categories: ['Branding', 'Posters', 'Social Media'],
    featured: false,
    display_order: 5,
    status: 'active',
  },
  {
    name: 'Jamia Nadwiya Edavanna',
    slug: 'jamia-nadwiya-edavanna',
    logo_url: null,
    short_description:
      'Institutional communication design, event posters, and documentary video production.',
    industry: 'Education & Institution',
    work_categories: ['Graphic Design', 'Posters', 'Video Production'],
    featured: false,
    display_order: 6,
    status: 'active',
  },
  {
    name: 'Corvex Fitness',
    slug: 'corvex-fitness',
    logo_url: null,
    short_description:
      'High-energy fitness campaigns, motivational reels, and digital branding.',
    industry: 'Fitness & Wellness',
    work_categories: ['Branding', 'Campaigns', 'Video Production'],
    featured: false,
    display_order: 7,
    status: 'active',
  },
  {
    name: 'Nice Mobiles',
    slug: 'nice-mobiles',
    logo_url: null,
    short_description:
      'Retail offer posters, product launch reels, and commercial campaigns.',
    industry: 'Retail & Consumer Tech',
    work_categories: ['Posters', 'Social Media', 'Campaigns'],
    featured: false,
    display_order: 8,
    status: 'active',
  },
  {
    name: 'Alain Architecture',
    slug: 'alain-architecture',
    logo_url: null,
    short_description:
      'Architectural showcase presentation, minimal brand identity, and project films.',
    industry: 'Architecture & Design',
    work_categories: ['Branding', 'Graphic Design', 'Video Production'],
    featured: false,
    display_order: 9,
    status: 'active',
  },
  {
    name: 'Gourmet Cloud Kitchen',
    slug: 'gourmet-cloud-kitchen',
    logo_url: null,
    short_description:
      'Digital-first culinary identity, delivery campaign graphics, and food reels.',
    industry: 'Culinary & Cloud Kitchen',
    work_categories: ['Branding', 'Social Media', 'Posters'],
    featured: false,
    display_order: 10,
    status: 'active',
  },
  {
    name: 'Celes Lifestyle',
    slug: 'celes-lifestyle',
    logo_url: null,
    short_description:
      'Editorial lifestyle direction, fashion lookbooks, and visual storytelling.',
    industry: 'Lifestyle & Fashion',
    work_categories: ['Branding', 'Campaigns', 'Social Media'],
    featured: false,
    display_order: 11,
    status: 'active',
  },
  {
    name: 'Toi Cafe',
    slug: 'toi-cafe',
    logo_url: null,
    short_description:
      'Cafe visual identity, atmospheric photography direction, and Instagram Reels.',
    industry: 'Cafe & Specialty Coffee',
    work_categories: ['Branding', 'Social Media', 'Video Production'],
    featured: false,
    display_order: 12,
    status: 'active',
  },
  {
    name: 'Al-Khaleej Tours and Travels',
    slug: 'al-khaleej-tours-and-travels',
    logo_url: null,
    short_description:
      'Travel campaign posters, seasonal package creatives, and destination reels.',
    industry: 'Travel & Tourism',
    work_categories: ['Posters', 'Campaigns', 'Social Media'],
    featured: false,
    display_order: 13,
    status: 'active',
  },
  {
    name: 'Zufra Restaurant',
    slug: 'zufra-restaurant',
    logo_url: null,
    short_description:
      'Signature dining creatives, campaign posters, and culinary video showcases.',
    industry: 'Hospitality & Dining',
    work_categories: ['Branding', 'Posters', 'Video Production'],
    featured: false,
    display_order: 14,
    status: 'active',
  },
]

const SEED_CATEGORIES: Array<Omit<Category, 'id' | 'created_at'>> = [
  {
    name: 'Graphic Design',
    slug: 'graphic-design',
    description: 'Visual identity systems, editorial print, and key visuals.',
    display_order: 0,
    status: 'active',
  },
  {
    name: 'Posters',
    slug: 'posters',
    description: 'Campaign posters, event key arts, and launch prints.',
    display_order: 1,
    status: 'active',
  },
  {
    name: 'Branding',
    slug: 'branding',
    description: 'Complete brand architecture, marks, and guidelines.',
    display_order: 2,
    status: 'active',
  },
  {
    name: 'Social Media',
    slug: 'social-media',
    description: 'High-impact social creatives and content systems.',
    display_order: 3,
    status: 'active',
  },
  {
    name: 'Motion Graphics',
    slug: 'motion-graphics',
    description: 'Kinetic typography, 2D/3D motion, and title sequences.',
    display_order: 4,
    status: 'active',
  },
  {
    name: 'Video Production',
    slug: 'video-production',
    description: 'Short-form films, commercial reels, and brand stories.',
    display_order: 5,
    status: 'active',
  },
  {
    name: 'Campaigns',
    slug: 'campaigns',
    description: 'Integrated multi-channel creative launch campaigns.',
    display_order: 6,
    status: 'active',
  },
  {
    name: 'Other Creative Works',
    slug: 'other-creative-works',
    description: 'Experimental direction and custom digital commissions.',
    display_order: 7,
    status: 'active',
  },
]

async function fetchLegacySupabaseRows<T>(table: string): Promise<T[] | null> {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ||
    process.env.VITE_SUPABASE_URL?.trim()
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.VITE_SUPABASE_ANON_KEY?.trim()

  if (!url || !key || url.includes('your-project-id')) {
    return null
  }

  try {
    const res = await fetch(`${url}/rest/v1/${table}?select=*`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) return null
    const data = (await res.json()) as unknown
    return Array.isArray(data) ? (data as T[]) : null
  } catch {
    return null
  }
}

export async function ensureMongoIndexesAndSeed(db: Db): Promise<void> {
  // 1. Create performance & uniqueness indexes safely (idempotent)
  await Promise.all([
    db.collection('admin_profiles').createIndex({ id: 1 }, { unique: true }),
    db
      .collection('admin_profiles')
      .createIndex({ user_id: 1 }, { unique: true }),
    db.collection('admin_profiles').createIndex({ email: 1 }, { unique: true }),
    db.collection('admin_activity_logs').createIndex({ created_at: -1 }),
    db.collection('site_settings').createIndex({ id: 1 }, { unique: true }),
    db.collection('clients').createIndex({ id: 1 }, { unique: true }),
    db.collection('clients').createIndex({ slug: 1 }, { unique: true }),
    db
      .collection('clients')
      .createIndex({ status: 1, display_order: 1, name: 1 }),
    db.collection('categories').createIndex({ id: 1 }, { unique: true }),
    db.collection('categories').createIndex({ slug: 1 }, { unique: true }),
    db.collection('categories').createIndex({ status: 1, display_order: 1 }),
    db.collection('projects').createIndex({ id: 1 }, { unique: true }),
    db.collection('projects').createIndex({ slug: 1 }, { unique: true }),
    db
      .collection('projects')
      .createIndex({ status: 1, show_in_portfolio: 1, display_order: 1 }),
    db
      .collection('projects')
      .createIndex({ client_id: 1, status: 1, display_order: 1 }),
    db.collection('project_media').createIndex({ id: 1 }, { unique: true }),
    db
      .collection('project_media')
      .createIndex({ project_id: 1, display_order: 1 }),
    db
      .collection('project_media')
      .createIndex({ client_id: 1, status: 1, display_order: 1 }),
    db
      .collection('project_media')
      .createIndex({ show_in_featured_works: 1, status: 1, display_order: 1 }),
    db.collection('hero_videos').createIndex({ id: 1 }, { unique: true }),
    db
      .collection('hero_videos')
      .createIndex({ is_active: 1, display_order: 1, created_at: -1 }),
    db.collection('hero_videos').createIndex(
      { file_hash: 1 },
      {
        unique: true,
        partialFilterExpression: { file_hash: { $type: 'string' } },
      },
    ),
    db
      .collection('upload_chunks')
      .createIndex({ upload_id: 1, chunk_index: 1 }, { unique: true }),
    db
      .collection('upload_chunks')
      .createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db
      .collection('hero-videos.files')
      .createIndex({ filename: 1, uploadDate: -1 }),
    db
      .collection('portfolio-images.files')
      .createIndex({ filename: 1, uploadDate: -1 }),
  ])

  const now = new Date().toISOString()

  // 2. Ensure default Admin account exists (BV-PORTFOLIO / BV-PORTFOLIO123)
  const adminCount = await db.collection('admin_profiles').countDocuments()
  if (adminCount === 0) {
    const uid = crypto.randomUUID()
    await db.collection('admin_profiles').insertOne({
      id: crypto.randomUUID(),
      user_id: uid,
      email: DEFAULT_ADMIN_EMAIL,
      username: 'bv-portfolio',
      password_hash: hashPassword(DEFAULT_ADMIN_PASSWORD),
      role: 'super_admin',
      created_at: now,
    })
  }

  // 3. Ensure default Site Settings exist (pull from legacy Supabase if configured)
  const existingSettings = await db
    .collection('site_settings')
    .findOne({ id: 'default' })
  if (!existingSettings) {
    const legacySettings =
      await fetchLegacySupabaseRows<SiteSettings>('site_settings')
    const baseSettings: SiteSettings = legacySettings?.[0] ?? {
      id: 'default',
      site_title: 'BETROVERSE — Creative & Digital Agency Showcase',
      brand_name: 'Betroverse',
      tagline: 'Your vision, our craft.',
      hero_badge: 'BETROVERSE — AGENCY SHOWCASE',
      hero_headline_primary: 'A creative studio for',
      hero_headline_secondary: 'bold digital craft.',
      hero_description:
        'Betroverse partners with ambitious brands to build unmistakable identities, campaigns, and interactive web experiences.',
      agency_intro_heading: 'Built for brands that refuse to blend in.',
      agency_description:
        'Betroverse combines strategic rigor with expressive craft—uniting identity design, social-first video storytelling, and modern web engineering into cohesive flagship launches.',
      contact_heading: 'Have a vision ready to launch?',
      contact_description:
        'Tell us about your brand, campaign timeline, and creative goals.',
      contact_email: 'hello@betroverse.com',
      contact_phone: null,
      contact_location: null,
      social_links: [
        { label: 'Instagram', url: 'https://www.instagram.com/' },
      ],
      marquee_items: [
        'Brand Architecture',
        'Creative Direction',
        'Motion & Reels',
        'Digital Experiences',
      ],
      hero_max_active_videos: 5,
      hero_video_max_size_mb: 25,
      updated_at: now,
    }

    await db.collection('site_settings').insertOne({
      ...baseSettings,
      id: 'default',
      hero_max_active_videos: baseSettings.hero_max_active_videos ?? 5,
      hero_video_max_size_mb: baseSettings.hero_video_max_size_mb ?? 25,
      updated_at: baseSettings.updated_at || now,
    })
  }

  // 4. Import or seed Clients (14 core Betroverse clients)
  const clientsCount = await db.collection('clients').countDocuments()
  if (clientsCount === 0) {
    const legacyClients = await fetchLegacySupabaseRows<Client>('clients')
    const docs =
      legacyClients && legacyClients.length > 0
        ? legacyClients.map((c) => ({
            ...c,
            id: c.id || crypto.randomUUID(),
            work_categories: Array.isArray(c.work_categories)
              ? c.work_categories
              : [],
            created_at: c.created_at || now,
            updated_at: c.updated_at || now,
          }))
        : SEED_CLIENTS.map((c) => ({
            ...c,
            id: crypto.randomUUID(),
            created_at: now,
            updated_at: now,
          }))

    if (docs.length > 0) {
      await db.collection('clients').insertMany(docs, { ordered: false }).catch(
        () => undefined,
      )
    }
  }

  // 5. Import or seed Categories
  const categoriesCount = await db.collection('categories').countDocuments()
  if (categoriesCount === 0) {
    const legacyCategories =
      await fetchLegacySupabaseRows<Category>('categories')
    const docs =
      legacyCategories && legacyCategories.length > 0
        ? legacyCategories.map((c) => ({
            ...c,
            id: c.id || crypto.randomUUID(),
            created_at: c.created_at || now,
          }))
        : SEED_CATEGORIES.map((c) => ({
            ...c,
            id: crypto.randomUUID(),
            created_at: now,
          }))

    if (docs.length > 0) {
      await db
        .collection('categories')
        .insertMany(docs, { ordered: false })
        .catch(() => undefined)
    }
  }

  // 6. Import readable public Projects & Project Media from Supabase if empty
  const projectsCount = await db.collection('projects').countDocuments()
  if (projectsCount === 0) {
    const legacyProjects = await fetchLegacySupabaseRows<Project>('projects')
    if (legacyProjects && legacyProjects.length > 0) {
      await db
        .collection('projects')
        .insertMany(legacyProjects, { ordered: false })
        .catch(() => undefined)
    }
  }

  const mediaCount = await db.collection('project_media').countDocuments()
  if (mediaCount === 0) {
    const legacyMedia =
      await fetchLegacySupabaseRows<ProjectMedia>('project_media')
    if (legacyMedia && legacyMedia.length > 0) {
      await db
        .collection('project_media')
        .insertMany(legacyMedia, { ordered: false })
        .catch(() => undefined)
    }
  }

  const heroCount = await db.collection('hero_videos').countDocuments()
  if (heroCount === 0) {
    const legacyHero = await fetchLegacySupabaseRows<HeroVideo>('hero_videos')
    if (legacyHero && legacyHero.length > 0) {
      await db
        .collection('hero_videos')
        .insertMany(legacyHero, { ordered: false })
        .catch(() => undefined)
    }
  }
}

import type { SiteSettings } from '@/types/database'

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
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
  social_links: [{ label: 'Instagram', url: 'https://www.instagram.com/' }],
  marquee_items: [
    'Brand Architecture',
    'Creative Direction',
    'Motion & Reels',
    'Digital Experiences',
  ],
  hero_max_active_videos: 5,
  hero_video_max_size_mb: 25,
  updated_at: new Date(0).toISOString(),
}

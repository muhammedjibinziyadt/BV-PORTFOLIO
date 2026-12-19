export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type CategoryStatus = 'active' | 'inactive'
export type ProjectStatus = 'draft' | 'published' | 'archived'
export type MediaType = 'image' | 'video'
export type MediaRole = 'poster' | 'branding' | 'gallery' | 'thumbnail'
export type EmbedProvider =
  | 'instagram_reel'
  | 'instagram_post'
  | 'youtube'
  | 'youtube_short'
  | 'vimeo'
export type MediaPublishStatus = 'draft' | 'published'
export type ClientStatus = 'active' | 'inactive'
export type AdminRole = 'admin' | 'super_admin'
export type ActivityEntityType =
  | 'project'
  | 'category'
  | 'media'
  | 'settings'
  | 'client'
  | 'hero_video'

export interface SocialLinkItem {
  label: string
  url: string
}

export interface AdminProfile {
  id: string
  user_id: string
  email: string
  role: AdminRole
  created_at: string
}

export interface AdminActivityLog {
  id: string
  actor_user_id: string | null
  actor_email: string | null
  action: string
  entity_type: ActivityEntityType
  entity_id: string | null
  entity_label: string
  metadata: Json
  created_at: string
}

export interface SiteSettings {
  id: string
  site_title: string
  brand_name: string
  tagline: string
  hero_badge: string
  hero_headline_primary: string
  hero_headline_secondary: string
  hero_description: string
  agency_intro_heading: string
  agency_description: string
  contact_heading: string
  contact_description: string
  contact_email: string
  contact_phone: string | null
  contact_location: string | null
  social_links: SocialLinkItem[]
  marquee_items: string[]
  hero_max_active_videos?: number
  hero_video_max_size_mb?: number
  updated_at: string
}

export interface HeroVideo {
  id: string
  title: string
  video_storage_path: string
  video_url: string
  thumbnail_storage_path: string | null
  thumbnail_url: string | null
  file_size_bytes: number | null
  file_hash: string | null
  mime_type: string
  display_order: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export type HeroVideoInsert = Partial<HeroVideo> & {
  title: string
  video_storage_path: string
  video_url: string
}

export type HeroVideoUpdate = Partial<HeroVideo>

export interface Category {
  id: string
  name: string
  slug: string
  description: string | null
  display_order: number
  status: CategoryStatus
  created_at: string
}

export type CategoryInsert = Partial<Category> & {
  name: string
  slug: string
}

export type CategoryUpdate = Partial<Category>
export type CategoryWithProjectCount = Category & { project_count: number }

export interface Client {
  id: string
  name: string
  slug: string
  logo_url: string | null
  short_description: string | null
  industry: string | null
  work_categories: string[]
  featured: boolean
  display_order: number
  status: ClientStatus
  created_at: string
  updated_at: string
}

export type ClientInsert = Partial<Client> & {
  name: string
  slug: string
}

export type ClientUpdate = Partial<Client>
export type ClientWithStats = Client & {
  published_projects_count: number
  published_media_count: number
  featured_videos_count: number
  resolved_categories: string[]
  cover_image_url: string | null
}

export interface Project {
  id: string
  title: string
  slug: string
  description: string | null
  client_name: string | null
  client_id: string | null
  category_id: string | null
  project_type: string | null
  thumbnail_url: string | null
  seo_title: string | null
  seo_description: string | null
  og_image_url: string | null
  show_in_portfolio: boolean
  show_in_client_showcase: boolean
  featured: boolean
  display_order: number
  status: ProjectStatus
  created_at: string
  updated_at: string
}

export type ProjectInsert = Partial<Project> & {
  title: string
  slug: string
}

export type ProjectUpdate = Partial<Project>

export interface ProjectMedia {
  id: string
  project_id: string
  client_id: string | null
  media_type: MediaType
  media_role: MediaRole
  media_url: string
  original_url: string | null
  embed_url: string | null
  thumbnail_url: string | null
  embed_provider: EmbedProvider | null
  title: string | null
  description: string | null
  category_id: string | null
  show_in_portfolio: boolean
  show_in_client_showcase: boolean
  show_in_featured_works: boolean
  featured: boolean
  status: MediaPublishStatus
  display_order: number
  verified_views: number | null
  verified_likes: number | null
  verified_comments: number | null
  followers_gained: number | null
  metrics_measured_at: string | null
  metrics_verified_by: string | null
  storage_path: string | null
  mime_type: string | null
  file_size: number | null
  width: number | null
  height: number | null
  alt_text: string | null
  caption: string | null
  embed_id: string | null
  metadata: Json
  created_at: string
}

export type ProjectMediaInsert = Partial<ProjectMedia> & {
  project_id: string
  media_type: MediaType
  media_url: string
}

export type ProjectMediaUpdate = Partial<ProjectMedia>

export type ProjectWithRelations = Project & {
  category: Category | null
  client?: Client | null
  media: ProjectMedia[]
}

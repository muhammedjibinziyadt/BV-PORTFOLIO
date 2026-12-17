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

export type Database = {
  public: {
    Tables: {
      admin_profiles: {
        Row: {
          id: string
          user_id: string
          email: string
          role: AdminRole
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          email: string
          role?: AdminRole
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          email?: string
          role?: AdminRole
          created_at?: string
        }
        Relationships: []
      }
      admin_activity_logs: {
        Row: {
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
        Insert: {
          id?: string
          actor_user_id?: string | null
          actor_email?: string | null
          action: string
          entity_type: ActivityEntityType
          entity_id?: string | null
          entity_label: string
          metadata?: Json
          created_at?: string
        }
        Update: {
          id?: string
          actor_user_id?: string | null
          actor_email?: string | null
          action?: string
          entity_type?: ActivityEntityType
          entity_id?: string | null
          entity_label?: string
          metadata?: Json
          created_at?: string
        }
        Relationships: []
      }
      site_settings: {
        Row: {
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
          social_links: Json
          marquee_items: Json
          hero_max_active_videos?: number
          hero_video_max_size_mb?: number
          updated_at: string
        }
        Insert: {
          id?: string
          site_title?: string
          brand_name?: string
          tagline?: string
          hero_badge?: string
          hero_headline_primary?: string
          hero_headline_secondary?: string
          hero_description?: string
          agency_intro_heading?: string
          agency_description?: string
          contact_heading?: string
          contact_description?: string
          contact_email?: string
          contact_phone?: string | null
          contact_location?: string | null
          social_links?: Json
          marquee_items?: Json
          hero_max_active_videos?: number
          hero_video_max_size_mb?: number
          updated_at?: string
        }
        Update: {
          id?: string
          site_title?: string
          brand_name?: string
          tagline?: string
          hero_badge?: string
          hero_headline_primary?: string
          hero_headline_secondary?: string
          hero_description?: string
          agency_intro_heading?: string
          agency_description?: string
          contact_heading?: string
          contact_description?: string
          contact_email?: string
          contact_phone?: string | null
          contact_location?: string | null
          social_links?: Json
          marquee_items?: Json
          hero_max_active_videos?: number
          hero_video_max_size_mb?: number
          updated_at?: string
        }
        Relationships: []
      }
      clients: {
        Row: {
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
        Insert: {
          id?: string
          name: string
          slug: string
          logo_url?: string | null
          short_description?: string | null
          industry?: string | null
          work_categories?: string[]
          featured?: boolean
          display_order?: number
          status?: ClientStatus
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          logo_url?: string | null
          short_description?: string | null
          industry?: string | null
          work_categories?: string[]
          featured?: boolean
          display_order?: number
          status?: ClientStatus
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          id: string
          name: string
          slug: string
          description: string | null
          display_order: number
          status: CategoryStatus
          created_at: string
        }
        Insert: {
          id?: string
          name: string
          slug: string
          description?: string | null
          display_order?: number
          status?: CategoryStatus
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          slug?: string
          description?: string | null
          display_order?: number
          status?: CategoryStatus
          created_at?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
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
        Insert: {
          id?: string
          title: string
          slug: string
          description?: string | null
          client_name?: string | null
          client_id?: string | null
          category_id?: string | null
          project_type?: string | null
          thumbnail_url?: string | null
          seo_title?: string | null
          seo_description?: string | null
          og_image_url?: string | null
          show_in_portfolio?: boolean
          show_in_client_showcase?: boolean
          featured?: boolean
          display_order?: number
          status?: ProjectStatus
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          title?: string
          slug?: string
          description?: string | null
          client_name?: string | null
          client_id?: string | null
          category_id?: string | null
          project_type?: string | null
          thumbnail_url?: string | null
          seo_title?: string | null
          seo_description?: string | null
          og_image_url?: string | null
          show_in_portfolio?: boolean
          show_in_client_showcase?: boolean
          featured?: boolean
          display_order?: number
          status?: ProjectStatus
          created_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'projects_category_id_fkey'
            columns: ['category_id']
            isOneToOne: false
            referencedRelation: 'categories'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'projects_client_id_fkey'
            columns: ['client_id']
            isOneToOne: false
            referencedRelation: 'clients'
            referencedColumns: ['id']
          },
        ]
      }
      project_media: {
        Row: {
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
        Insert: {
          id?: string
          project_id: string
          client_id?: string | null
          media_type: MediaType
          media_role?: MediaRole
          media_url: string
          original_url?: string | null
          embed_url?: string | null
          thumbnail_url?: string | null
          embed_provider?: EmbedProvider | null
          title?: string | null
          description?: string | null
          category_id?: string | null
          show_in_portfolio?: boolean
          show_in_client_showcase?: boolean
          show_in_featured_works?: boolean
          featured?: boolean
          status?: MediaPublishStatus
          display_order?: number
          verified_views?: number | null
          verified_likes?: number | null
          verified_comments?: number | null
          followers_gained?: number | null
          metrics_measured_at?: string | null
          metrics_verified_by?: string | null
          storage_path?: string | null
          mime_type?: string | null
          file_size?: number | null
          width?: number | null
          height?: number | null
          alt_text?: string | null
          caption?: string | null
          embed_id?: string | null
          metadata?: Json
          created_at?: string
        }
        Update: {
          id?: string
          project_id?: string
          client_id?: string | null
          media_type?: MediaType
          media_role?: MediaRole
          media_url?: string
          original_url?: string | null
          embed_url?: string | null
          thumbnail_url?: string | null
          embed_provider?: EmbedProvider | null
          title?: string | null
          description?: string | null
          category_id?: string | null
          show_in_portfolio?: boolean
          show_in_client_showcase?: boolean
          show_in_featured_works?: boolean
          featured?: boolean
          status?: MediaPublishStatus
          display_order?: number
          verified_views?: number | null
          verified_likes?: number | null
          verified_comments?: number | null
          followers_gained?: number | null
          metrics_measured_at?: string | null
          metrics_verified_by?: string | null
          storage_path?: string | null
          mime_type?: string | null
          file_size?: number | null
          width?: number | null
          height?: number | null
          alt_text?: string | null
          caption?: string | null
          embed_id?: string | null
          metadata?: Json
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'project_media_project_id_fkey'
            columns: ['project_id']
            isOneToOne: false
            referencedRelation: 'projects'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'project_media_category_id_fkey'
            columns: ['category_id']
            isOneToOne: false
            referencedRelation: 'categories'
            referencedColumns: ['id']
          },
        ]
      }
      hero_videos: {
        Row: {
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
        Insert: {
          id?: string
          title: string
          video_storage_path: string
          video_url: string
          thumbnail_storage_path?: string | null
          thumbnail_url?: string | null
          file_size_bytes?: number | null
          file_hash?: string | null
          mime_type?: string
          display_order?: number
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          title?: string
          video_storage_path?: string
          video_url?: string
          thumbnail_storage_path?: string | null
          thumbnail_url?: string | null
          file_size_bytes?: number | null
          file_hash?: string | null
          mime_type?: string
          display_order?: number
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: {
      is_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
    }
    Enums: Record<string, never>
  }
}

export type AdminProfile = Database['public']['Tables']['admin_profiles']['Row']
export type AdminActivityLog =
  Database['public']['Tables']['admin_activity_logs']['Row']

export type SiteSettingsRow = Database['public']['Tables']['site_settings']['Row']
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

export type HeroVideo = Database['public']['Tables']['hero_videos']['Row']
export type HeroVideoInsert = Database['public']['Tables']['hero_videos']['Insert']
export type HeroVideoUpdate = Database['public']['Tables']['hero_videos']['Update']

export type Category = Database['public']['Tables']['categories']['Row']
export type CategoryInsert = Database['public']['Tables']['categories']['Insert']
export type CategoryUpdate = Database['public']['Tables']['categories']['Update']
export type CategoryWithProjectCount = Category & { project_count: number }

export type Client = Database['public']['Tables']['clients']['Row']
export type ClientInsert = Database['public']['Tables']['clients']['Insert']
export type ClientUpdate = Database['public']['Tables']['clients']['Update']
export type ClientWithStats = Client & {
  published_projects_count: number
  published_media_count: number
  featured_videos_count: number
  resolved_categories: string[]
  cover_image_url: string | null
}

export type Project = Database['public']['Tables']['projects']['Row']
export type ProjectInsert = Database['public']['Tables']['projects']['Insert']
export type ProjectUpdate = Database['public']['Tables']['projects']['Update']

export type ProjectMedia = Database['public']['Tables']['project_media']['Row']
export type ProjectMediaInsert =
  Database['public']['Tables']['project_media']['Insert']
export type ProjectMediaUpdate =
  Database['public']['Tables']['project_media']['Update']

export type ProjectWithRelations = Project & {
  category: Category | null
  media: ProjectMedia[]
}

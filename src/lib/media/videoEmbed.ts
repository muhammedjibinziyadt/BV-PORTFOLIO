import type { EmbedProvider } from '@/types/database'
import { safeHttpUrlSchema } from '@/lib/schemas/url'
import { ServiceError } from '@/lib/services/errors'

export interface VideoEmbedFallback {
  provider: EmbedProvider
  providerLabel: string
  externalUrl: string
  thumbnailUrl: string | null
  unavailableMessage: string
}

export interface ParsedVideoEmbed {
  provider: EmbedProvider
  embedId: string
  originalUrl: string
  canonicalUrl: string
  embedUrl: string
  defaultAspectRatio: '9:16' | '4:5' | '16:9'
  suggestedThumbnailUrl: string | null
  supportsOfficialScript: boolean
  fallback: VideoEmbedFallback
}

export interface VideoProviderDefinition {
  provider: EmbedProvider
  label: string
  hosts: ReadonlySet<string>
  defaultAspectRatio: '9:16' | '4:5' | '16:9'
  supportsOfficialScript: boolean
}

export const VIDEO_PROVIDERS: Record<EmbedProvider, VideoProviderDefinition> = {
  instagram_reel: {
    provider: 'instagram_reel',
    label: 'Instagram Reel',
    hosts: new Set(['instagram.com', 'www.instagram.com', 'm.instagram.com']),
    defaultAspectRatio: '9:16',
    supportsOfficialScript: true,
  },
  instagram_post: {
    provider: 'instagram_post',
    label: 'Instagram Post',
    hosts: new Set([
      'instagram.com',
      'www.instagram.com',
      'm.instagram.com',
      'instagr.am',
      'www.instagr.am',
    ]),
    defaultAspectRatio: '4:5',
    supportsOfficialScript: true,
  },
  youtube: {
    provider: 'youtube',
    label: 'YouTube Video',
    hosts: new Set([
      'youtube.com',
      'www.youtube.com',
      'm.youtube.com',
      'youtu.be',
      'www.youtu.be',
    ]),
    defaultAspectRatio: '16:9',
    supportsOfficialScript: false,
  },
  youtube_short: {
    provider: 'youtube_short',
    label: 'YouTube Short',
    hosts: new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com']),
    defaultAspectRatio: '9:16',
    supportsOfficialScript: false,
  },
  vimeo: {
    provider: 'vimeo',
    label: 'Vimeo Video',
    hosts: new Set(['vimeo.com', 'www.vimeo.com', 'player.vimeo.com']),
    defaultAspectRatio: '16:9',
    supportsOfficialScript: false,
  },
}

const SHORTCODE_REGEX = /^[A-Za-z0-9_-]{5,32}$/
const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/
const VIMEO_ID_REGEX = /^[0-9]{4,16}$/

export function sanitizeTextMetadata(input: string | null | undefined): string | null {
  if (!input) return null
  const cleaned = input
    .replace(/<[^>]*>/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
  return cleaned.length > 0 ? cleaned : null
}

export function getVideoProviderLabel(provider: EmbedProvider): string {
  return VIDEO_PROVIDERS[provider]?.label ?? 'External Video'
}

export function getVideoEmbedFallback(
  provider: EmbedProvider,
  mediaUrl: string,
  thumbnailUrl: string | null = null,
): VideoEmbedFallback {
  const providerLabel = getVideoProviderLabel(provider)
  const availabilityNote =
    provider === 'instagram_reel' || provider === 'instagram_post'
      ? 'Availability depends on public Instagram account and Meta embed permissions.'
      : 'This video may be private or restricted from external embedding.'

  return {
    provider,
    providerLabel,
    externalUrl: mediaUrl,
    thumbnailUrl,
    unavailableMessage: `Embed unavailable. ${availabilityNote}`,
  }
}

function parseInstagramPath(
  pathname: string,
): { provider: 'instagram_reel' | 'instagram_post'; kind: 'reel' | 'p' | 'tv'; shortcode: string } | null {
  const segments = pathname.split('/').filter(Boolean)
  if (segments.length < 2) return null

  for (let i = 0; i < segments.length - 1; i += 1) {
    const segment = segments[i]?.toLowerCase()
    const candidate = segments[i + 1]

    if (!candidate || !SHORTCODE_REGEX.test(candidate)) {
      continue
    }

    if (segment === 'reel' || segment === 'reels') {
      return {
        provider: 'instagram_reel',
        kind: 'reel',
        shortcode: candidate,
      }
    }

    if (segment === 'p' || segment === 'tv') {
      return {
        provider: 'instagram_post',
        kind: segment,
        shortcode: candidate,
      }
    }
  }

  return null
}

function parseYouTubeUrl(
  url: URL,
): { provider: 'youtube' | 'youtube_short'; videoId: string } | null {
  const host = url.hostname.toLowerCase()
  const segments = url.pathname.split('/').filter(Boolean)

  if (host === 'youtu.be' || host === 'www.youtu.be') {
    const id = segments[0]
    return id && YOUTUBE_ID_REGEX.test(id)
      ? { provider: 'youtube', videoId: id }
      : null
  }

  if (segments.length >= 2 && segments[0].toLowerCase() === 'shorts') {
    const id = segments[1]
    return id && YOUTUBE_ID_REGEX.test(id)
      ? { provider: 'youtube_short', videoId: id }
      : null
  }

  const vParam = url.searchParams.get('v')
  if (vParam && YOUTUBE_ID_REGEX.test(vParam)) {
    return { provider: 'youtube', videoId: vParam }
  }

  if (
    segments.length >= 2 &&
    ['embed', 'live'].includes(segments[0].toLowerCase())
  ) {
    const id = segments[1]
    return id && YOUTUBE_ID_REGEX.test(id)
      ? { provider: 'youtube', videoId: id }
      : null
  }

  return null
}

function parseVimeoUrl(url: URL): string | null {
  const segments = url.pathname.split('/').filter(Boolean)
  for (let i = segments.length - 1; i >= 0; i -= 1) {
    const segment = segments[i]
    if (segment && VIMEO_ID_REGEX.test(segment)) {
      return segment
    }
  }
  return null
}

export function parseVideoEmbedUrl(
  rawUrl: string,
  customThumbnailUrl: string | null = null,
): ParsedVideoEmbed {
  let safeThumb: string | null = null
  if (customThumbnailUrl !== null && customThumbnailUrl.trim().length > 0) {
    const parsedThumb = safeHttpUrlSchema.safeParse(customThumbnailUrl)
    if (!parsedThumb.success) {
      throw new ServiceError(
        'VALIDATION_ERROR',
        'Custom thumbnail URL must use https:// or http:// protocol.',
      )
    }
    safeThumb = parsedThumb.data
  }
  const normalizedThumb = safeThumb
  const trimmed = rawUrl.trim()

  if (!trimmed) {
    throw new ServiceError('VALIDATION_ERROR', 'Video URL is required.')
  }

  if (/<iframe|<script|<blockquote|<[^>]+>/i.test(trimmed)) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      'Arbitrary HTML or iframe markup is not allowed. Paste a direct Instagram, YouTube, or Vimeo URL instead.',
    )
  }

  let url: URL
  try {
    url = new URL(trimmed)
  } catch {
    throw new ServiceError('VALIDATION_ERROR', 'Invalid video URL format.')
  }

  if (url.protocol !== 'https:') {
    throw new ServiceError(
      'VALIDATION_ERROR',
      'Video URL must use https:// protocol.',
    )
  }

  const lowerPath = url.pathname.toLowerCase()
  if (/\.(mp4|mov|webm|m4v|avi|mkv)$/i.test(lowerPath)) {
    throw new ServiceError(
      'VALIDATION_ERROR',
      'Direct video file URLs are not permitted. Provide an Instagram, YouTube, or Vimeo page URL.',
    )
  }

  const host = url.hostname.toLowerCase()

  if (VIDEO_PROVIDERS.instagram_post.hosts.has(host)) {
    const ig = parseInstagramPath(url.pathname)
    if (!ig) {
      throw new ServiceError(
        'VALIDATION_ERROR',
        'Invalid Instagram URL. Provide a public Instagram Reel (/reel/...) or Post (/p/...) URL.',
      )
    }

    const canonicalUrl = `https://www.instagram.com/${ig.kind}/${ig.shortcode}/`
    const embedUrl = `https://www.instagram.com/${ig.kind}/${ig.shortcode}/embed/`
    const def = VIDEO_PROVIDERS[ig.provider]

    return {
      provider: ig.provider,
      embedId: ig.shortcode,
      originalUrl: trimmed,
      canonicalUrl,
      embedUrl,
      defaultAspectRatio: def.defaultAspectRatio,
      suggestedThumbnailUrl: normalizedThumb,
      supportsOfficialScript: true,
      fallback: getVideoEmbedFallback(
        ig.provider,
        canonicalUrl,
        normalizedThumb,
      ),
    }
  }

  if (VIDEO_PROVIDERS.youtube.hosts.has(host)) {
    const yt = parseYouTubeUrl(url)
    if (!yt) {
      throw new ServiceError(
        'VALIDATION_ERROR',
        'Invalid YouTube URL. Could not extract a valid 11-character video ID.',
      )
    }

    const canonicalUrl =
      yt.provider === 'youtube_short'
        ? `https://www.youtube.com/shorts/${yt.videoId}`
        : `https://www.youtube.com/watch?v=${yt.videoId}`
    const embedUrl = `https://www.youtube-nocookie.com/embed/${yt.videoId}?rel=0`
    const suggestedThumbnailUrl =
      normalizedThumb ?? `https://i.ytimg.com/vi/${yt.videoId}/hqdefault.jpg`
    const def = VIDEO_PROVIDERS[yt.provider]

    return {
      provider: yt.provider,
      embedId: yt.videoId,
      originalUrl: trimmed,
      canonicalUrl,
      embedUrl,
      defaultAspectRatio: def.defaultAspectRatio,
      suggestedThumbnailUrl,
      supportsOfficialScript: false,
      fallback: getVideoEmbedFallback(
        yt.provider,
        canonicalUrl,
        suggestedThumbnailUrl,
      ),
    }
  }

  if (VIDEO_PROVIDERS.vimeo.hosts.has(host)) {
    const videoId = parseVimeoUrl(url)
    if (!videoId) {
      throw new ServiceError(
        'VALIDATION_ERROR',
        'Invalid Vimeo URL. Could not extract a numeric Vimeo video ID.',
      )
    }

    const canonicalUrl = `https://vimeo.com/${videoId}`
    const embedUrl = `https://player.vimeo.com/video/${videoId}?dnt=1`

    return {
      provider: 'vimeo',
      embedId: videoId,
      originalUrl: trimmed,
      canonicalUrl,
      embedUrl,
      defaultAspectRatio: '16:9',
      suggestedThumbnailUrl: normalizedThumb,
      supportsOfficialScript: false,
      fallback: getVideoEmbedFallback(
        'vimeo',
        canonicalUrl,
        normalizedThumb,
      ),
    }
  }

  throw new ServiceError(
    'VALIDATION_ERROR',
    'Unsupported video provider. Supported platforms: Instagram Reels, Instagram Posts, YouTube, YouTube Shorts, and Vimeo.',
  )
}

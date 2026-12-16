'use client'

import { ArrowUpRight, Film, Loader2, Play } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { loadAndProcessInstagramEmbed } from '@/lib/media/instagramScript'
import { getVideoProviderLabel } from '@/lib/media/videoEmbed'
import type { EmbedProvider, ProjectMedia } from '@/types/database'
import { cn } from '@/utils/cn'

interface VideoEmbedPlayerProps {
  media: ProjectMedia
  className?: string
}

function resolveCanonicalUrl(media: ProjectMedia): string {
  return media.media_url
}

function resolveEmbedUrl(media: ProjectMedia): string {
  if (media.embed_url && media.embed_url.startsWith('https://')) {
    return media.embed_url
  }

  const meta = (media.metadata ?? {}) as Record<string, unknown>
  if (typeof meta.embedUrl === 'string' && meta.embedUrl.startsWith('https://')) {
    return meta.embedUrl
  }

  if (media.embed_provider === 'instagram_reel' && media.embed_id) {
    return `https://www.instagram.com/reel/${media.embed_id}/embed/`
  }
  if (media.embed_provider === 'instagram_post' && media.embed_id) {
    return `https://www.instagram.com/p/${media.embed_id}/embed/`
  }
  if (
    (media.embed_provider === 'youtube' ||
      media.embed_provider === 'youtube_short') &&
    media.embed_id
  ) {
    return `https://www.youtube-nocookie.com/embed/${media.embed_id}?rel=0`
  }
  if (media.embed_provider === 'vimeo' && media.embed_id) {
    return `https://player.vimeo.com/video/${media.embed_id}?dnt=1`
  }
  return media.media_url
}

function resolveAspectClass(media: ProjectMedia): string {
  const meta = (media.metadata ?? {}) as Record<string, unknown>
  const ratio = meta.defaultAspectRatio
  if (
    ratio === '9:16' ||
    media.embed_provider === 'instagram_reel' ||
    media.embed_provider === 'youtube_short'
  ) {
    return 'aspect-[9/16] max-h-[620px] mx-auto'
  }
  if (ratio === '4:5' || media.embed_provider === 'instagram_post') {
    return 'aspect-[4/5] max-h-[580px] mx-auto'
  }
  return 'aspect-video'
}

export function VideoEmbedPlayer({ media, className }: VideoEmbedPlayerProps) {
  // Always start in thumbnail/preview facade mode so zero embed scripts or
  // third-party iframes load on initial page paint and zero videos autoplay.
  const [activated, setActivated] = useState(false)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const igContainerRef = useRef<HTMLDivElement | null>(null)

  const provider: EmbedProvider = media.embed_provider ?? 'youtube'
  const providerLabel = getVideoProviderLabel(provider)
  const isInstagram =
    provider === 'instagram_reel' || provider === 'instagram_post'
  const canonicalUrl = resolveCanonicalUrl(media)
  const embedUrl = resolveEmbedUrl(media)
  const aspectClass = resolveAspectClass(media)
  const displayTitle =
    media.title ?? media.caption ?? media.alt_text ?? `${providerLabel} showcase`

  useEffect(() => {
    if (!activated || !isInstagram || failed) return

    let cancelled = false
    setLoading(true)

    const timeoutId = window.setTimeout(() => {
      if (cancelled) return
      const renderedIframe =
        igContainerRef.current?.querySelector('iframe.instagram-media-rendered') ??
        igContainerRef.current?.querySelector('iframe')
      if (!renderedIframe) {
        setLoading(false)
        setFailed(true)
      }
    }, 6500)

    loadAndProcessInstagramEmbed(igContainerRef.current)
      .then(() => {
        if (cancelled) return
        // Give embed.js a brief moment to swap blockquote for iframe
        window.setTimeout(() => {
          if (!cancelled) {
            setLoading(false)
          }
        }, 500)
      })
      .catch(() => {
        if (!cancelled) {
          setLoading(false)
          setFailed(true)
        }
      })

    return () => {
      cancelled = true
      window.clearTimeout(timeoutId)
    }
  }, [activated, isInstagram, failed, canonicalUrl])

  const handleActivate = () => {
    setFailed(false)
    setLoading(true)
    setActivated(true)
  }

  return (
    <div
      className={cn(
        'overflow-hidden rounded-[22px] border border-black/[0.08] bg-white shadow-xs',
        className,
      )}
    >
      <div className={cn('relative w-full overflow-hidden bg-[#0a0b0d]', aspectClass)}>
        {/* 1. Preview Facade (No third-party scripts or iframes until clicked) */}
        {!activated && !failed && (
          <button
            type="button"
            onClick={handleActivate}
            aria-label={`Load and play ${displayTitle} (${providerLabel})`}
            className="group relative flex h-full w-full flex-col items-center justify-center overflow-hidden p-6 text-center text-white"
          >
            {media.thumbnail_url ? (
              <img
                src={media.thumbnail_url}
                alt={media.alt_text ?? displayTitle}
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-[#0a0b0d] via-[#111815] to-[#064e3b]" />
            )}
            <div className="absolute inset-0 bg-black/35 transition-colors group-hover:bg-black/25" />

            <span className="relative z-10 inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#00d26a] text-[#0a0b0d] shadow-lg transition-transform duration-300 group-hover:scale-110">
              <Play className="ml-0.5 h-5 w-5 fill-current" />
            </span>
            <span className="relative z-10 mt-3 rounded-full bg-black/70 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
              Load {providerLabel}
            </span>
          </button>
        )}

        {/* 2. Loading Indicator Overlay */}
        {activated && loading && !failed && (
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-[#0a0b0d]/80 text-white backdrop-blur-xs">
            <Loader2 className="h-6 w-6 animate-spin text-[#00d26a]" />
            <span className="text-xs text-neutral-300">
              Loading {providerLabel}...
            </span>
          </div>
        )}

        {/* 3a. Official Instagram Blockquote + On-Demand embed.js */}
        {activated && isInstagram && !failed && (
          <div
            ref={igContainerRef}
            className="flex h-full w-full items-center justify-center overflow-y-auto bg-white p-2"
          >
            <blockquote
              className="instagram-media w-full"
              data-instgrm-permalink={canonicalUrl}
              data-instgrm-version="14"
              style={{
                background: '#FFFFFF',
                border: 0,
                borderRadius: '12px',
                margin: '0 auto',
                maxWidth: '540px',
                width: '100%',
              }}
            >
              <a
                href={canonicalUrl}
                target="_blank"
                rel="noreferrer"
                className="block p-4 text-center text-xs text-neutral-600 underline"
              >
                View this post on Instagram
              </a>
            </blockquote>
          </div>
        )}

        {/* 3b. Privacy-Enhanced YouTube / YouTube Shorts / Vimeo Iframe */}
        {activated && !isInstagram && !failed && (
          <iframe
            src={embedUrl}
            title={displayTitle}
            loading="lazy"
            allow="clipboard-write; encrypted-media; picture-in-picture; web-share"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            onLoad={() => setLoading(false)}
            onError={() => {
              setLoading(false)
              setFailed(true)
            }}
            className="h-full w-full border-0"
          />
        )}

        {/* 4. Graceful Unavailable / Private Fallback */}
        {failed && (
          <div className="relative flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center text-white">
            {media.thumbnail_url && (
              <>
                <img
                  src={media.thumbnail_url}
                  alt={displayTitle}
                  className="absolute inset-0 h-full w-full object-cover opacity-30"
                />
                <div className="absolute inset-0 bg-black/65" />
              </>
            )}
            <div className="relative z-10 flex max-w-xs flex-col items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-[#b8ff3b]">
                <Film className="h-5 w-5" />
              </span>
              <p className="text-xs leading-relaxed text-neutral-200">
                {isInstagram
                  ? 'This Instagram embed is currently unavailable due to account privacy or platform restrictions.'
                  : `This ${providerLabel} embed could not be loaded here.`}
              </p>
              <a
                href={canonicalUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#00d26a] px-4 py-2 text-xs font-semibold text-[#0a0b0d]"
              >
                <span>Open on {providerLabel}</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        )}
      </div>

      {/* Card Footer */}
      <div className="flex items-center justify-between gap-3 border-t border-black/[0.06] bg-white px-4 py-3 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#f3f4f6] px-2.5 py-0.5 font-medium text-[#0a0b0d]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
            {providerLabel}
          </span>
          {(media.title || media.caption) && (
            <span className="truncate font-medium text-[#0a0b0d]">
              {media.title || media.caption}
            </span>
          )}
        </div>
        <a
          href={canonicalUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex shrink-0 items-center gap-1 font-medium text-[#0a0b0d] hover:text-[#00a854]"
        >
          <span>Open</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  )
}

'use client'

import { ArrowUpRight, Film, Loader2, Play, RotateCcw } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import {
  loadAndProcessInstagramEmbed,
  mountAndProcessInstagramEmbed,
} from '@/lib/media/instagramScript'
import { getVideoProviderLabel } from '@/lib/media/videoEmbed'
import type { EmbedProvider, ProjectMedia } from '@/types/database'
import { cn } from '@/utils/cn'

interface VideoEmbedPlayerProps {
  media: ProjectMedia
  className?: string
  dark?: boolean
  autoEmbedOnView?: boolean
  autoActivate?: boolean
  hideFooter?: boolean
}

function InstagramGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  )
}

function resolveExternalOpenUrl(media: ProjectMedia): string {
  const original = media.original_url?.trim()
  if (original && original.startsWith('https://')) {
    return original
  }
  return media.media_url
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
    return 'aspect-[9/16]'
  }
  if (ratio === '4:5' || media.embed_provider === 'instagram_post') {
    return 'aspect-[4/5]'
  }
  return 'aspect-video'
}

export function VideoEmbedPlayer({
  media,
  className,
  dark = false,
  autoEmbedOnView = true,
  autoActivate = false,
  hideFooter = false,
}: VideoEmbedPlayerProps) {
  const provider: EmbedProvider = media.embed_provider ?? 'youtube'
  const providerLabel = getVideoProviderLabel(provider)
  const isInstagram =
    provider === 'instagram_reel' || provider === 'instagram_post'

  const [activated, setActivated] = useState(() => Boolean(autoActivate))
  const [loading, setLoading] = useState(() => Boolean(autoActivate))
  const [failed, setFailed] = useState(false)
  const [embedReady, setEmbedReady] = useState(false)

  const cardRef = useRef<HTMLDivElement | null>(null)
  const igHostRef = useRef<HTMLDivElement | null>(null)

  const canonicalUrl = resolveCanonicalUrl(media)
  const externalOpenUrl = resolveExternalOpenUrl(media)
  const embedUrl = resolveEmbedUrl(media)
  const aspectClass = resolveAspectClass(media)
  const displayTitle =
    media.title ?? media.caption ?? media.alt_text ?? `${providerLabel} showcase`

  // Sync immediate activation when autoActivate or source URL changes (e.g. Admin Preview)
  useEffect(() => {
    setFailed(false)
    setEmbedReady(false)
    if (autoActivate) {
      setActivated(true)
      setLoading(true)
    }
  }, [autoActivate, canonicalUrl])

  // Lazy-activate Instagram official embeds as cards approach viewport
  useEffect(() => {
    if (activated || !autoEmbedOnView || !isInstagram) return
    const target = cardRef.current
    if (!target) return

    if (typeof IntersectionObserver === 'undefined') {
      setActivated(true)
      setLoading(true)
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setLoading(true)
          setActivated(true)
          observer.disconnect()
        }
      },
      { rootMargin: '240px 0px' },
    )

    observer.observe(target)
    return () => {
      observer.disconnect()
    }
  }, [activated, autoEmbedOnView, isInstagram])

  // Mount official Instagram blockquote in isolated DOM container & initialize embed.js
  useEffect(() => {
    if (!activated || !isInstagram || failed) return
    const host = igHostRef.current
    if (!host) return

    let cancelled = false
    setLoading(true)
    setEmbedReady(false)

    mountAndProcessInstagramEmbed(host, canonicalUrl)

    const markIframeReady = (iframe: HTMLIFrameElement) => {
      let settled = false
      const settle = () => {
        if (settled || cancelled) return
        settled = true
        setEmbedReady(true)
        setLoading(false)
      }

      iframe.addEventListener('load', settle, { once: true })
      // Safety net so a slow/early cross-origin load event never leaves the spinner stuck
      window.setTimeout(settle, 900)
    }

    const existingIframe = host.querySelector<HTMLIFrameElement>(
      'iframe.instagram-media-rendered, iframe',
    )
    if (existingIframe) {
      markIframeReady(existingIframe)
    }

    const mo = new MutationObserver(() => {
      if (cancelled) return
      const rendered = host.querySelector<HTMLIFrameElement>(
        'iframe.instagram-media-rendered, iframe',
      )
      if (rendered) {
        markIframeReady(rendered)
        mo.disconnect()
      }
    })
    mo.observe(host, { childList: true, subtree: true })

    const timeoutId = window.setTimeout(() => {
      if (cancelled) return
      const renderedIframe =
        host.querySelector('iframe.instagram-media-rendered') ??
        host.querySelector('iframe')
      if (!renderedIframe) {
        setLoading(false)
        setFailed(true)
      } else {
        setEmbedReady(true)
        setLoading(false)
      }
    }, 8500)

    loadAndProcessInstagramEmbed(host).catch(() => {
      if (!cancelled) {
        setLoading(false)
        setFailed(true)
      }
    })

    return () => {
      cancelled = true
      mo.disconnect()
      window.clearTimeout(timeoutId)
      host.replaceChildren()
    }
  }, [activated, isInstagram, failed, canonicalUrl])

  const handleActivate = () => {
    setFailed(false)
    setEmbedReady(false)
    setLoading(true)
    setActivated(true)
  }

  return (
    <div
      ref={cardRef}
      className={cn(
        'overflow-hidden rounded-[24px] transition-all duration-300',
        dark
          ? 'border border-white/10 bg-[#0b0d11] text-white shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)]'
          : 'border border-black/[0.08] bg-white text-[#0a0b0d] shadow-xs',
        className,
      )}
    >
      <div
        className={cn(
          'relative mx-auto w-full overflow-hidden bg-[#06070a]',
          aspectClass,
        )}
      >
        {/* Top Instagram Branding Pill shown on facade/loading only (never covers active embed header) */}
        {isInstagram && !embedReady && !failed && (
          <a
            href={externalOpenUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open ${displayTitle} on Instagram (new tab)`}
            className="absolute right-3 top-3 z-30 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/70 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md transition-colors hover:border-[#00d26a]/70 hover:bg-black/90 hover:text-[#b8ff3b]"
          >
            <InstagramGlyph className="h-3.5 w-3.5 text-white" />
            <span>Instagram</span>
            <ArrowUpRight className="h-3 w-3 opacity-80" />
          </a>
        )}

        {/* 1. Facade Mode (Used when autoEmbedOnView is disabled or for non-IG click-to-load) */}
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
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/45 transition-colors group-hover:bg-black/30" />

            <span className="relative z-10 inline-flex h-14 w-14 items-center justify-center rounded-full bg-white/15 text-white ring-1 ring-white/25 backdrop-blur-md transition-transform duration-300 group-hover:scale-110 group-hover:bg-[#00d26a] group-hover:text-[#0a0b0d]">
              {isInstagram ? (
                <InstagramGlyph className="h-6 w-6" />
              ) : (
                <Play className="ml-0.5 h-5 w-5 fill-current" />
              )}
            </span>
            <span className="relative z-10 mt-3 rounded-full bg-black/70 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
              Watch {providerLabel}
            </span>
          </button>
        )}

        {/* 2. Loading Indicator Overlay while Official Player Initializes */}
        {activated && loading && !failed && (
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2.5 bg-[#06070a]/90 text-white backdrop-blur-xs">
            {media.thumbnail_url && (
              <img
                src={media.thumbnail_url}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full object-cover opacity-25 blur-[2px]"
              />
            )}
            <span className="relative z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10 ring-1 ring-white/15">
              <Loader2 className="h-5 w-5 animate-spin text-[#00d26a]" />
            </span>
            <span className="relative z-10 text-xs font-medium text-neutral-200">
              Loading official {providerLabel}...
            </span>
          </div>
        )}

        {/* 3a. Official Instagram Embed Mount Host (Isolated from React child reconciliation) */}
        {activated && isInstagram && !failed && (
          <div
            ref={igHostRef}
            data-instagram-embed-host={media.embed_id ?? media.id}
            className={cn(
              'flex h-full w-full items-start justify-center overflow-y-auto bg-[#0a0b0d] transition-opacity duration-300 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
              embedReady ? 'opacity-100' : 'opacity-95',
            )}
          />
        )}

        {/* 3b. Privacy-Enhanced YouTube / YouTube Shorts / Vimeo Iframe */}
        {activated && !isInstagram && !failed && (
          <iframe
            src={embedUrl}
            title={displayTitle}
            loading="lazy"
            allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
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
            {media.thumbnail_url ? (
              <>
                <img
                  src={media.thumbnail_url}
                  alt={displayTitle}
                  className="absolute inset-0 h-full w-full object-cover opacity-35"
                />
                <div className="absolute inset-0 bg-black/70" />
              </>
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-[#0a0b0d] via-[#11151d] to-[#0a0b0d]" />
            )}
            <div className="relative z-10 flex max-w-xs flex-col items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-[#b8ff3b]">
                {isInstagram ? (
                  <InstagramGlyph className="h-5 w-5" />
                ) : (
                  <Film className="h-5 w-5" />
                )}
              </span>
              <p className="text-xs leading-relaxed text-neutral-200">
                {isInstagram
                  ? 'This Instagram Reel could not be embedded directly (it may be private, age-restricted, or blocked).'
                  : `This ${providerLabel} embed could not be loaded here.`}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <a
                  href={externalOpenUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#00d26a] px-4 py-2 text-xs font-semibold text-[#0a0b0d] hover:bg-[#b8ff3b]"
                >
                  <span>Open on Instagram</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
                <button
                  type="button"
                  onClick={handleActivate}
                  className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/10 px-3 py-2 text-xs font-medium text-white hover:bg-white/20"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Retry</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Card Footer */}
      {!hideFooter && (
        <div
          className={cn(
            'flex items-center justify-between gap-3 border-t px-4 py-3 text-xs',
            dark
              ? 'border-white/10 bg-[#10131a] text-neutral-200'
              : 'border-black/[0.06] bg-white text-[#0a0b0d]',
          )}
        >
          <div className="flex min-w-0 items-center gap-2">
            <span
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium',
                dark
                  ? 'bg-white/10 text-white'
                  : 'bg-[#f3f4f6] text-[#0a0b0d]',
              )}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
              {providerLabel}
            </span>
            {(media.title || media.caption) && (
              <span className="truncate font-medium">
                {media.title || media.caption}
              </span>
            )}
          </div>
          <a
            href={externalOpenUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(
              'inline-flex shrink-0 items-center gap-1 font-medium transition-colors',
              dark
                ? 'text-[#b8ff3b] hover:text-white'
                : 'text-[#0a0b0d] hover:text-[#00a854]',
            )}
          >
            <span>Open</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      )}
    </div>
  )
}

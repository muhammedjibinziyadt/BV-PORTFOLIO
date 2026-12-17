'use client'

import Link from 'next/link'
import {
  ArrowUpRight,
  Calendar,
  Eye,
  Heart,
  MessageCircle,
  TrendingUp,
} from 'lucide-react'
import { VideoEmbedPlayer } from '@/components/portfolio/VideoEmbedPlayer'
import { getVideoProviderLabel } from '@/lib/media/videoEmbed'
import type { ProjectMediaWithProject } from '@/lib/services/media.service'

function formatMetric(value: number): string {
  return new Intl.NumberFormat('en', {
    notation: value >= 1000 ? 'compact' : 'standard',
    maximumFractionDigits: 1,
  }).format(value)
}

export function FeaturedVideoCard({
  video,
  showClientLink = true,
  dark = false,
  autoActivate = false,
}: {
  video: ProjectMediaWithProject
  showClientLink?: boolean
  dark?: boolean
  autoActivate?: boolean
}) {
  const providerLabel = video.embed_provider
    ? getVideoProviderLabel(video.embed_provider)
    : 'Video'

  const hasMetrics =
    video.verified_views != null ||
    video.verified_likes != null ||
    video.verified_comments != null ||
    video.followers_gained != null

  return (
    <article
      className={
        dark
          ? 'flex flex-col justify-between overflow-hidden rounded-[22px] border border-white/10 bg-[#0d1016] text-white shadow-[0_24px_60px_-24px_rgba(0,0,0,0.85)] transition-all duration-300'
          : 'flex flex-col justify-between overflow-hidden rounded-[24px] border border-black/[0.07] bg-white p-4 text-[#0a0b0d] shadow-xs transition-all duration-300 hover:-translate-y-1'
      }
    >
      <div>
        <VideoEmbedPlayer
          media={video}
          dark={dark}
          autoActivate={autoActivate}
          className={dark ? 'rounded-none border-0 shadow-none' : undefined}
        />

        <div
          className={
            dark
              ? 'mt-3 flex flex-wrap items-center justify-between gap-2 px-3.5'
              : 'mt-4 flex flex-wrap items-center justify-between gap-2 px-1'
          }
        >
          <div className="flex flex-wrap items-center gap-1.5">
            {showClientLink && video.client && (
              <Link
                href={`/clients/${video.client.slug}`}
                className={
                  dark
                    ? 'inline-flex items-center gap-1 rounded-full bg-[#00d26a] px-2.5 py-0.5 text-[11px] font-semibold text-[#0a0b0d] hover:bg-[#b8ff3b]'
                    : 'inline-flex items-center gap-1 rounded-full bg-[#0a0b0d] px-2.5 py-0.5 text-[11px] font-semibold text-[#b8ff3b] hover:bg-[#00d26a] hover:text-[#0a0b0d]'
                }
              >
                <span>{video.client.name}</span>
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            )}
            <span
              className={
                dark
                  ? 'rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] text-neutral-300'
                  : 'rounded-full border border-black/10 bg-[#f3f4f6] px-2.5 py-0.5 font-mono text-[10px] text-[#52525b]'
              }
            >
              {providerLabel}
            </span>
          </div>

          {video.category && (
            <span
              className={
                dark
                  ? 'text-[11px] text-neutral-400'
                  : 'text-[11px] text-[#6b7280]'
              }
            >
              {video.category.name}
            </span>
          )}
        </div>

        {(video.title || video.caption) && !dark && (
          <h3 className="mt-2.5 px-1 text-sm font-semibold leading-snug">
            {video.title || video.caption}
          </h3>
        )}
        {video.description && (
          <p
            className={
              dark
                ? 'mt-1.5 line-clamp-2 px-3.5 text-xs text-neutral-400'
                : 'mt-1 line-clamp-2 px-1 text-xs text-[#6b7280]'
            }
          >
            {video.description}
          </p>
        )}
        {dark && !hasMetrics && !video.metrics_measured_at && (
          <div className="h-3" />
        )}
      </div>

      {/* Verified Performance Statistics (strictly admin-entered; never invented) */}
      {(hasMetrics || video.metrics_measured_at) && (
        <div
          className={
            dark
              ? 'mt-3 border-t border-white/10 px-3.5 pb-3.5 pt-3'
              : 'mt-4 border-t border-black/[0.06] pt-3'
          }
        >
          {hasMetrics && (
            <div className="grid grid-cols-2 gap-2 px-1">
              {video.verified_views != null && (
                <div className="flex items-center gap-1.5 text-xs">
                  <Eye className="h-3.5 w-3.5 text-[#00d26a]" />
                  <span className="font-semibold">
                    {formatMetric(video.verified_views)}
                  </span>
                  <span className={dark ? 'text-neutral-400' : 'text-[#6b7280]'}>
                    views
                  </span>
                </div>
              )}
              {video.verified_likes != null && (
                <div className="flex items-center gap-1.5 text-xs">
                  <Heart className="h-3.5 w-3.5 text-[#00d26a]" />
                  <span className="font-semibold">
                    {formatMetric(video.verified_likes)}
                  </span>
                  <span className={dark ? 'text-neutral-400' : 'text-[#6b7280]'}>
                    likes
                  </span>
                </div>
              )}
              {video.verified_comments != null && (
                <div className="flex items-center gap-1.5 text-xs">
                  <MessageCircle className="h-3.5 w-3.5 text-[#00d26a]" />
                  <span className="font-semibold">
                    {formatMetric(video.verified_comments)}
                  </span>
                  <span className={dark ? 'text-neutral-400' : 'text-[#6b7280]'}>
                    comments
                  </span>
                </div>
              )}
              {video.followers_gained != null && (
                <div className="flex items-center gap-1.5 text-xs">
                  <TrendingUp className="h-3.5 w-3.5 text-[#00d26a]" />
                  <span className="font-semibold">
                    +{formatMetric(video.followers_gained)}
                  </span>
                  <span className={dark ? 'text-neutral-400' : 'text-[#6b7280]'}>
                    followers
                  </span>
                </div>
              )}
            </div>
          )}

          {video.metrics_measured_at && (
            <p
              className={
                dark
                  ? 'mt-2 flex items-center gap-1.5 px-1 font-mono text-[10px] text-neutral-400'
                  : 'mt-2 flex items-center gap-1.5 px-1 font-mono text-[10px] text-[#6b7280]'
              }
            >
              <Calendar className="h-3 w-3" />
              <span>
                Measured{' '}
                {new Date(video.metrics_measured_at).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'short',
                  day: 'numeric',
                })}
                {video.metrics_verified_by
                  ? ` • Verified by ${video.metrics_verified_by}`
                  : ''}
              </span>
            </p>
          )}
        </div>
      )}
    </article>
  )
}

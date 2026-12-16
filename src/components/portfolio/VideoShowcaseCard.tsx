import { Link } from '@tanstack/react-router'
import { ArrowUpRight } from 'lucide-react'
import { VideoEmbedPlayer } from './VideoEmbedPlayer'
import type { ProjectMediaWithProject } from '@/lib/services/media.service'

interface VideoShowcaseCardProps {
  video: ProjectMediaWithProject
}

export function VideoShowcaseCard({ video }: VideoShowcaseCardProps) {
  return (
    <article className="flex flex-col justify-between gap-3">
      <VideoEmbedPlayer media={video} />

      <div className="flex items-start justify-between gap-3 px-1">
        <div className="min-w-0">
          {video.title && (
            <h3 className="truncate text-sm font-semibold text-[#0a0b0d]">
              {video.title}
            </h3>
          )}
          {video.description && (
            <p className="mt-0.5 line-clamp-2 text-xs text-[#6b7280]">
              {video.description}
            </p>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[#6b7280]">
            {video.category && <span>{video.category.name}</span>}
            {video.project && (
              <Link
                to="/portfolio/$slug"
                params={{ slug: video.project.slug }}
                className="inline-flex items-center gap-0.5 font-medium text-[#0a0b0d] hover:text-[#00a854]"
              >
                <span>{video.project.title}</span>
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </article>
  )
}

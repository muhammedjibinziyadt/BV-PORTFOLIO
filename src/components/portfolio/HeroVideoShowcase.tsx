'use client'

import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { HeroVideo } from '@/types/database'
import { cn } from '@/utils/cn'

interface HeroVideoShowcaseProps {
  videos: HeroVideo[]
  leftPillLabel?: string
  rightPillLabel?: string
}

const FAN_TRANSFORMS_5 = [
  'lg:-rotate-6 lg:translate-y-4 lg:z-10',
  'lg:-rotate-3 lg:translate-y-1.5 lg:z-20',
  'lg:rotate-0 lg:translate-y-0 lg:z-30 lg:scale-[1.04]',
  'lg:rotate-3 lg:translate-y-1.5 lg:z-20',
  'lg:rotate-6 lg:translate-y-4 lg:z-10',
]

const FAN_TRANSFORMS_3 = [
  'sm:-rotate-4 sm:translate-y-3 sm:z-10',
  'sm:rotate-0 sm:translate-y-0 sm:z-20 sm:scale-[1.04]',
  'sm:rotate-4 sm:translate-y-3 sm:z-10',
]

const EMPTY_HERO_SLOTS = [
  { code: '01', label: 'Brand Reels', tone: 'bg-[#0a0b0d] text-white' },
  { code: '02', label: 'Motion Craft', tone: 'bg-[#12161d] text-white' },
  { code: '03', label: 'Betroverse Studio', tone: 'bg-[#00d26a] text-[#0a0b0d]' },
  { code: '04', label: 'Launch Films', tone: 'bg-[#12161d] text-white' },
  { code: '05', label: 'Digital Stories', tone: 'bg-[#0a0b0d] text-white' },
]

function getFanTransform(index: number, total: number): string {
  if (total <= 1) return 'z-20'
  if (total === 2) {
    return index === 0
      ? 'sm:-rotate-3 sm:translate-y-2 z-10'
      : 'sm:rotate-3 sm:translate-y-2 z-10'
  }
  if (total === 3) return FAN_TRANSFORMS_3[index] ?? ''
  if (total === 4) {
    const four = [
      'lg:-rotate-5 lg:translate-y-3 z-10',
      'lg:-rotate-2 lg:translate-y-0 z-20',
      'lg:rotate-2 lg:translate-y-0 z-20',
      'lg:rotate-5 lg:translate-y-3 z-10',
    ]
    return four[index] ?? ''
  }
  return FAN_TRANSFORMS_5[index % 5] ?? ''
}

export function HeroVideoShowcase({
  videos,
  leftPillLabel = '@betroverse',
  rightPillLabel = '@creative-direction',
}: HeroVideoShowcaseProps) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [hasError, setHasError] = useState(false)
  const [isMuted, setIsMuted] = useState(true)
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({})
  const videoElRef = useRef<HTMLVideoElement | null>(null)
  const trackRef = useRef<HTMLDivElement | null>(null)

  const activeIndex = activeId
    ? videos.findIndex((v) => v.id === activeId)
    : -1
  const activeVideo = activeIndex >= 0 ? videos[activeIndex] : null

  const stopAndClose = () => {
    if (videoElRef.current) {
      try {
        videoElRef.current.pause()
        videoElRef.current.currentTime = 0
      } catch {}
    }
    setActiveId(null)
    setIsLoading(false)
    setHasError(false)
  }

  const selectVideo = (video: HeroVideo) => {
    if (activeId === video.id) return
    if (videoElRef.current) {
      try {
        videoElRef.current.pause()
      } catch {}
    }
    setHasError(false)
    setIsLoading(true)
    setActiveId(video.id)
  }

  // Escape key closes inline player back to thumbnail deck
  useEffect(() => {
    if (!activeId) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopAndClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeId])

  // Ensure muted autoplay triggers cleanly on newly mounted active video
  useEffect(() => {
    const el = videoElRef.current
    if (!el || !activeVideo) return
    el.muted = isMuted
    const playPromise = el.play()
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Fallback to native controls if device blocks automatic start
        setIsLoading(false)
      })
    }
  }, [activeVideo?.id])

  const stepActive = (dir: -1 | 1) => {
    if (videos.length === 0 || activeIndex < 0) return
    const nextIdx = (activeIndex + dir + videos.length) % videos.length
    selectVideo(videos[nextIdx])
  }

  const scrollDesktopTrack = (dir: -1 | 1) => {
    const el = trackRef.current
    if (!el) return
    el.scrollBy({ left: dir * 240, behavior: 'smooth' })
  }

  return (
    <div className="relative mx-auto mt-10 flex w-full max-w-[1040px] flex-col items-center">
      {/* Floating Context Pills Preserving Exact Reference Hero Aesthetics */}
      <div className="pointer-events-none relative hidden w-full max-w-[760px] justify-between px-8 sm:flex">
        <span className="animate-float-slow inline-flex items-center gap-1.5 rounded-full bg-[#0a0b0d] px-3.5 py-1.5 text-xs font-medium text-white shadow-lg">
          <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
          {leftPillLabel}
        </span>
        <span className="animate-float-delayed inline-flex items-center gap-1.5 rounded-full bg-[#b8ff3b] px-3.5 py-1.5 text-xs font-semibold text-[#0a0b0d] shadow-md">
          {rightPillLabel}
        </span>
      </div>

      {/* Inline Expanded Active Player Stage (when a card is clicked) */}
      {activeVideo ? (
        <div
          data-hero-active-player="true"
          className="relative mt-5 flex w-full flex-col items-center justify-center transition-all duration-300"
        >
          <div className="flex w-full items-center justify-center gap-3 sm:gap-6">
            {videos.length > 1 && (
              <button
                type="button"
                onClick={() => stepActive(-1)}
                aria-label="Previous hero video"
                className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white text-[#0a0b0d] shadow-sm transition-colors hover:border-[#00d26a] hover:bg-[#00d26a] sm:inline-flex"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}

            {/* Expanded 9:16 Inline Video Player */}
            <div className="relative aspect-[9/16] w-[275px] overflow-hidden rounded-[26px] border-2 border-[#00d26a]/75 bg-[#0a0b0d] shadow-[0_28px_70px_-18px_rgba(10,11,13,0.45)] transition-all duration-500 sm:w-[310px]">
              {/* Top Overlay Controls */}
              <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-center justify-between gap-2 bg-gradient-to-b from-black/75 via-black/30 to-transparent p-3">
                <span className="pointer-events-auto truncate rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-md">
                  {activeVideo.title}
                </span>

                <div className="pointer-events-auto flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !isMuted
                      setIsMuted(next)
                      if (videoElRef.current) {
                        videoElRef.current.muted = next
                      }
                    }}
                    aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-md transition-colors hover:bg-[#00d26a] hover:text-[#0a0b0d]"
                  >
                    {isMuted ? (
                      <VolumeX className="h-3.5 w-3.5" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={stopAndClose}
                    aria-label="Close video and return to gallery"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/65 text-white backdrop-blur-md transition-colors hover:bg-[#00d26a] hover:text-[#0a0b0d]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Loading Overlay until first frames can play */}
              {isLoading && !hasError && (
                <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-[#0a0b0d]/70 text-white backdrop-blur-xs">
                  <Loader2 className="h-6 w-6 animate-spin text-[#00d26a]" />
                  <span className="text-[11px] font-medium text-neutral-200">
                    Loading video...
                  </span>
                </div>
              )}

              {/* Error Fallback inside Active Card */}
              {hasError ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-white">
                  <p className="text-xs leading-relaxed text-neutral-300">
                    Could not play this video stream inline.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setHasError(false)
                      setIsLoading(true)
                      videoElRef.current?.load()
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#00d26a] px-4 py-2 text-xs font-semibold text-[#0a0b0d]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Retry</span>
                  </button>
                </div>
              ) : (
                <video
                  ref={videoElRef}
                  key={activeVideo.id}
                  src={activeVideo.video_url}
                  poster={activeVideo.thumbnail_url ?? undefined}
                  autoPlay
                  muted={isMuted}
                  loop
                  playsInline
                  controls
                  preload="metadata"
                  onWaiting={() => setIsLoading(true)}
                  onCanPlay={() => setIsLoading(false)}
                  onPlaying={() => setIsLoading(false)}
                  onError={() => {
                    setIsLoading(false)
                    setHasError(true)
                  }}
                  className="h-full w-full bg-black object-cover"
                />
              )}
            </div>

            {videos.length > 1 && (
              <button
                type="button"
                onClick={() => stepActive(1)}
                aria-label="Next hero video"
                className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full border border-black/10 bg-white text-[#0a0b0d] shadow-sm transition-colors hover:border-[#00d26a] hover:bg-[#00d26a] sm:inline-flex"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Quick Video Switcher Strip + Return to Gallery */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {videos.map((v, idx) => {
              const selected = v.id === activeVideo.id
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => selectVideo(v)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium transition-all',
                    selected
                      ? 'bg-[#0a0b0d] text-[#b8ff3b] ring-1 ring-[#00d26a]'
                      : 'border border-black/10 bg-white text-[#52525b] hover:border-black/25 hover:text-[#0a0b0d]',
                  )}
                >
                  <span className="font-mono text-[10px] opacity-70">
                    0{idx + 1}
                  </span>
                  <span className="max-w-[120px] truncate">{v.title}</span>
                </button>
              )
            })}
            <button
              type="button"
              onClick={stopAndClose}
              className="inline-flex items-center gap-1 rounded-full border border-black/15 bg-white px-3 py-1 text-[11px] font-semibold text-[#0a0b0d] hover:border-[#00d26a] hover:bg-[#00d26a]"
            >
              <X className="h-3 w-3" />
              <span>Return to Gallery</span>
            </button>
          </div>
        </div>
      ) : (
        /* Resting State: 9:16 Vertical Thumbnail Gallery (Zero Videos Preloaded) */
        <div className="relative mt-5 w-full">
          {videos.length > 5 && (
            <div className="mb-2 hidden justify-end gap-1.5 px-2 lg:flex">
              <button
                type="button"
                onClick={() => scrollDesktopTrack(-1)}
                aria-label="Scroll hero videos left"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-black/10 bg-white text-[#0a0b0d] hover:border-[#00d26a]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollDesktopTrack(1)}
                aria-label="Scroll hero videos right"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-black/10 bg-white text-[#0a0b0d] hover:border-[#00d26a]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}

          {videos.length > 0 ? (
            <div
              ref={trackRef}
              className={cn(
                'flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 py-8 scroll-smooth [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-4',
                videos.length <= 5 ? 'sm:justify-center' : 'lg:justify-start',
              )}
            >
              {videos.map((video, idx) => (
                <button
                  key={video.id}
                  type="button"
                  onClick={() => selectVideo(video)}
                  aria-label={`Play ${video.title}`}
                  className={cn(
                    'group relative aspect-[9/16] w-[54vw] max-w-[196px] shrink-0 snap-center cursor-pointer overflow-hidden rounded-[22px] border border-black/10 bg-[#0a0b0d] text-left shadow-[0_20px_45px_-16px_rgba(10,11,13,0.28)] transition-all duration-500 ease-out hover:z-40 hover:-translate-y-3 hover:rotate-0 hover:scale-[1.04] hover:border-[#00d26a]/70 sm:w-[172px] lg:w-[176px]',
                    getFanTransform(idx, Math.min(videos.length, 5)),
                  )}
                >
                  {video.thumbnail_url && !brokenThumbs[video.id] ? (
                    <img
                      src={video.thumbnail_url}
                      alt={video.title}
                      loading={idx < 3 ? 'eager' : 'lazy'}
                      decoding="async"
                      ref={(el) => {
                        if (
                          el &&
                          el.complete &&
                          el.naturalWidth === 0 &&
                          !brokenThumbs[video.id]
                        ) {
                          setBrokenThumbs((prev) => ({
                            ...prev,
                            [video.id]: true,
                          }))
                        }
                      }}
                      onError={() =>
                        setBrokenThumbs((prev) => ({ ...prev, [video.id]: true }))
                      }
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="absolute inset-0 bg-gradient-to-br from-[#0a0b0d] via-[#121c17] to-[#063822]" />
                  )}

                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/35 transition-opacity group-hover:via-black/10" />

                  {/* Subtle Top Badge */}
                  <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[#b8ff3b] backdrop-blur-sm">
                    <span className="h-1 w-1 rounded-full bg-[#00d26a]" />
                    <span>0{idx + 1}</span>
                  </span>

                  {/* Center Play Button */}
                  <span className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/45 text-white shadow-lg backdrop-blur-md transition-all duration-300 group-hover:scale-110 group-hover:border-[#00d26a] group-hover:bg-[#00d26a] group-hover:text-[#0a0b0d]">
                    <Play className="ml-0.5 h-5 w-5 fill-current" />
                  </span>

                  {/* Bottom Title */}
                  <div className="absolute inset-x-0 bottom-0 p-3.5 text-white">
                    <p className="line-clamp-2 text-xs font-semibold leading-snug">
                      {video.title}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            /* Clean Studio Fallback Slots when 0 active Hero Videos are published */
            <div className="flex snap-x snap-mandatory justify-start gap-3 overflow-x-auto px-4 py-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:justify-center sm:gap-4">
              {EMPTY_HERO_SLOTS.map((slot, idx) => (
                <div
                  key={slot.code}
                  className={cn(
                    'flex aspect-[9/16] w-[46vw] max-w-[168px] shrink-0 snap-center flex-col justify-between rounded-[22px] border border-black/[0.08] p-4 shadow-[0_18px_40px_-16px_rgba(10,11,13,0.18)] sm:w-[154px] lg:w-[166px]',
                    slot.tone,
                    getFanTransform(idx, 5),
                  )}
                >
                  <span className="font-mono text-[10px] opacity-60">
                    {slot.code}
                  </span>
                  <div className="flex flex-col gap-2">
                    <span
                      className={cn(
                        'inline-flex h-8 w-8 items-center justify-center rounded-full',
                        idx === 2
                          ? 'bg-[#0a0b0d]/15 text-[#0a0b0d]'
                          : 'bg-white/10 text-[#00d26a]',
                      )}
                    >
                      <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                    </span>
                    <p className="text-xs font-semibold leading-tight">
                      {slot.label}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

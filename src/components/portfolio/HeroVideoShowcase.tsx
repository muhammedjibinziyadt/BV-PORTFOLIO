'use client'

import { RotateCcw, Volume2, VolumeX } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { HeroVideo } from '@/types/database'
import { cn } from '@/utils/cn'

interface HeroVideoShowcaseProps {
  videos: HeroVideo[]
  leftPillLabel?: string
  rightPillLabel?: string
}

type SlotPosition = -2 | -1 | 0 | 1 | 2

/**
 * Overlapping 3D asymmetric fan geometry matching Reference Image 2:
 * - Slot 0: Large upright front-center card (z-30)
 * - Slots -1 / -2: Two partially visible cards stacked behind on the left
 * - Slots +1 / +2: Two partially visible cards stacked behind on the right
 */
const SLOT_CLASSES: Record<SlotPosition, string> = {
  [-2]: 'z-10 -translate-x-[102px] sm:-translate-x-[168px] lg:-translate-x-[232px] translate-y-6 sm:translate-y-7 -rotate-[12deg] scale-[0.80] sm:scale-[0.85] opacity-95',
  [-1]: 'z-20 -translate-x-[54px] sm:-translate-x-[92px] lg:-translate-x-[126px] translate-y-2.5 sm:translate-y-3 -rotate-[6deg] scale-[0.90] sm:scale-[0.93] opacity-98',
  [0]: 'z-30 translate-x-0 translate-y-0 rotate-0 scale-100 opacity-100',
  [1]: 'z-20 translate-x-[54px] sm:translate-x-[92px] lg:translate-x-[126px] translate-y-2.5 sm:translate-y-3 rotate-[6deg] scale-[0.90] sm:scale-[0.93] opacity-98',
  [2]: 'z-10 translate-x-[102px] sm:translate-x-[168px] lg:translate-x-[232px] translate-y-6 sm:translate-y-7 rotate-[12deg] scale-[0.80] sm:scale-[0.85] opacity-95',
}

const SLOT_INLINE_3D: Record<SlotPosition, string> = {
  [-2]: 'perspective(1200px) rotateY(10deg)',
  [-1]: 'perspective(1200px) rotateY(5deg)',
  [0]: 'perspective(1200px) rotateY(0deg)',
  [1]: 'perspective(1200px) rotateY(-5deg)',
  [2]: 'perspective(1200px) rotateY(-10deg)',
}

const EMPTY_HERO_SLOTS = [
  { code: '01', label: 'Brand Reels', tone: 'bg-[#0a0b0d] text-white' },
  { code: '02', label: 'Motion Craft', tone: 'bg-[#12161d] text-white' },
  { code: '03', label: 'Betroverse Studio', tone: 'bg-[#00d26a] text-[#0a0b0d]' },
  { code: '04', label: 'Launch Films', tone: 'bg-[#12161d] text-white' },
  { code: '05', label: 'Digital Stories', tone: 'bg-[#0a0b0d] text-white' },
]

function getSlotForIndex(
  index: number,
  centerIndex: number,
  total: number,
): SlotPosition {
  if (total <= 1) return 0
  let offset = index - centerIndex
  // Wrap symmetrically for 5 cards (or 3–4 cards) so left and right sides stay balanced
  if (total >= 3) {
    const half = Math.floor(total / 2)
    if (offset > half) offset -= total
    if (offset < -half) offset += total
  }
  if (offset <= -2) return -2
  if (offset >= 2) return 2
  return offset as SlotPosition
}

function getDefaultCenterIndex(total: number): number {
  if (total <= 1) return 0
  return Math.floor(total / 2)
}

export function HeroVideoShowcase({
  videos,
  leftPillLabel = '@betroverse',
  rightPillLabel = '@creative-direction',
}: HeroVideoShowcaseProps) {
  const displayVideos = useMemo(() => videos.slice(0, 5), [videos])
  const [centerIndex, setCenterIndex] = useState<number>(() =>
    getDefaultCenterIndex(displayVideos.length),
  )
  const [unmutedId, setUnmutedId] = useState<string | null>(null)
  const [isInView, setIsInView] = useState(true)
  const [isTabVisible, setIsTabVisible] = useState(true)
  const [playingIds, setPlayingIds] = useState<Record<string, boolean>>({})
  const [errorIds, setErrorIds] = useState<Record<string, boolean>>({})
  const [retryCounts, setRetryCounts] = useState<Record<string, number>>({})
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({})

  const containerRef = useRef<HTMLDivElement | null>(null)
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({})

  const shouldPlayVideos = isInView && isTabVisible

  // Clamp centerIndex cleanly if videos array changes
  useEffect(() => {
    setCenterIndex(getDefaultCenterIndex(displayVideos.length))
  }, [displayVideos.length])

  // Pause background decoding when tab is hidden
  useEffect(() => {
    if (typeof document === 'undefined') return
    const onVisChange = () => {
      setIsTabVisible(!document.hidden)
    }
    onVisChange()
    document.addEventListener('visibilitychange', onVisChange)
    return () => document.removeEventListener('visibilitychange', onVisChange)
  }, [])

  // Track showcase visibility via IntersectionObserver to manage autoplay & resources cleanly
  useEffect(() => {
    const node = containerRef.current
    if (!node || typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (entry) {
          setIsInView(entry.isIntersecting)
        }
      },
      { threshold: 0.05 },
    )

    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  const attemptPlay = useCallback(
    (id: string) => {
      const el = videoRefs.current[id]
      if (!el || !shouldPlayVideos) return

      const shouldMute = unmutedId !== id
      if (el.muted !== shouldMute) {
        el.muted = shouldMute
      }
      if (shouldMute) {
        el.defaultMuted = true
      }
      if (!el.paused) return

      const promise = el.play()
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {
          // If unmuted autoplay was blocked by browser policy, guarantee muted autoplay succeeds
          if (!el.muted) {
            el.muted = true
            el.defaultMuted = true
            setUnmutedId(null)
            el.play().catch(() => undefined)
          }
        })
      }
    },
    [shouldPlayVideos, unmutedId],
  )

  // Pause when offscreen or hidden tab, autoplay muted when visible
  useEffect(() => {
    for (const v of displayVideos) {
      const el = videoRefs.current[v.id]
      if (!el) continue
      if (shouldPlayVideos) {
        attemptPlay(v.id)
      } else if (!el.paused) {
        try {
          el.pause()
        } catch {}
      }
    }
  }, [attemptPlay, displayVideos, shouldPlayVideos])

  // Keep muted state synchronized on all mounted videos
  useEffect(() => {
    for (const v of displayVideos) {
      const el = videoRefs.current[v.id]
      if (!el) continue
      el.muted = unmutedId !== v.id
    }
  }, [displayVideos, unmutedId])

  const handleToggleSound = (
    e: React.MouseEvent,
    videoId: string,
  ) => {
    e.stopPropagation()
    const nextUnmuted = unmutedId === videoId ? null : videoId
    setUnmutedId(nextUnmuted)
    const el = videoRefs.current[videoId]
    if (el) {
      el.muted = nextUnmuted !== videoId
      if (el.paused) {
        el.play().catch(() => undefined)
      }
    }
  }

  const handleRetryVideo = (e: React.MouseEvent, videoId: string) => {
    e.stopPropagation()
    setErrorIds((prev) => ({ ...prev, [videoId]: false }))
    setRetryCounts((prev) => ({ ...prev, [videoId]: (prev[videoId] ?? 0) + 1 }))
    const el = videoRefs.current[videoId]
    if (el) {
      try {
        el.load()
        el.muted = true
        el.play().catch(() => undefined)
      } catch {}
    }
  }

  const handleCardSelect = (idx: number, videoId: string) => {
    if (idx !== centerIndex) {
      setCenterIndex(idx)
    }
    const el = videoRefs.current[videoId]
    if (el && el.paused) {
      attemptPlay(videoId)
    }
  }

  return (
    <div
      ref={containerRef}
      className="relative mx-auto mt-8 flex w-full max-w-[1040px] flex-col items-center sm:mt-10"
    >
      {/* Floating Context Pills Preserving Exact Betroverse Hero Aesthetics */}
      <div className="pointer-events-none relative flex w-full max-w-[780px] items-center justify-center gap-2 px-4 sm:justify-between sm:px-8">
        <span className="animate-float-slow inline-flex items-center gap-1.5 rounded-full bg-[#0a0b0d] px-3 py-1 text-[10px] font-medium text-white shadow-lg sm:px-3.5 sm:py-1.5 sm:text-xs">
          <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
          {leftPillLabel}
        </span>
        <span className="animate-float-delayed inline-flex items-center gap-1.5 rounded-full bg-[#b8ff3b] px-3 py-1 text-[10px] font-semibold text-[#0a0b0d] shadow-md sm:px-3.5 sm:py-1.5 sm:text-xs">
          {rightPillLabel}
        </span>
      </div>

      {/* Overlapping 5-Card 3D Fanned Showcase */}
      {displayVideos.length > 0 ? (
        <div
          data-hero-fan-deck="true"
          className="hero-deck-enter relative mt-4 flex h-[310px] w-full items-center justify-center overflow-visible sm:mt-5 sm:h-[380px] lg:h-[420px]"
        >
          {displayVideos.map((video, idx) => {
            const slot = getSlotForIndex(idx, centerIndex, displayVideos.length)
            const isCenter = slot === 0
            const isPlaying = Boolean(playingIds[video.id])
            const hasError = Boolean(errorIds[video.id])
            const isMuted = unmutedId !== video.id
            const retryTick = retryCounts[video.id] ?? 0
            const videoSrc =
              retryTick > 0
                ? `${video.video_url}${video.video_url.includes('?') ? '&' : '?'}r=${retryTick}`
                : video.video_url

            return (
              <div
                key={video.id}
                role="button"
                tabIndex={0}
                aria-label={`${video.title}${isCenter ? ' (Center featured)' : ' — Bring to front'}`}
                onClick={() => handleCardSelect(idx, video.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    handleCardSelect(idx, video.id)
                  }
                }}
                data-hero-card-slot={slot}
                style={{ contain: 'layout paint style' }}
                className={cn(
                  'group absolute aspect-[9/16] w-[156px] cursor-pointer select-none overflow-hidden rounded-[22px] bg-[#0a0b0d] transition-[transform,opacity,border-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] sm:w-[196px] sm:rounded-[24px] lg:w-[222px] lg:rounded-[26px]',
                  isCenter
                    ? 'border border-[#00d26a]/65 shadow-[0_24px_48px_-14px_rgba(10,11,13,0.42),0_0_0_1px_rgba(0,210,106,0.22)] hover:-translate-y-2 hover:scale-[1.02]'
                    : 'border border-black/15 shadow-[0_18px_36px_-16px_rgba(10,11,13,0.28)] hover:z-40 hover:-translate-y-2.5 hover:border-[#00d26a]/55',
                  SLOT_CLASSES[slot],
                )}
              >
                <div
                  className="relative h-full w-full"
                  style={{ transform: `${SLOT_INLINE_3D[slot]} translateZ(0)` }}
                >
                  {/* Fallback gradient + subtle pulse shown cleanly until video renders first live frame */}
                  <div className="absolute inset-0 flex flex-col justify-between bg-gradient-to-br from-[#0a0b0d] via-[#0d1f17] to-[#063822] p-3">
                    {!isPlaying && !hasError && (
                      <div
                        aria-hidden="true"
                        className="mt-auto mb-10 h-1.5 w-10 animate-pulse rounded-full bg-[#00d26a]/45"
                      />
                    )}
                  </div>

                  {/* Thumbnail preview shown strictly behind/until video renders live frames or if playback fails */}
                  {video.thumbnail_url &&
                    !brokenThumbs[video.id] &&
                    (!isPlaying || hasError) && (
                      <img
                        src={video.thumbnail_url}
                        alt={video.title}
                        loading="eager"
                        decoding="async"
                        onError={() =>
                          setBrokenThumbs((prev) => ({
                            ...prev,
                            [video.id]: true,
                          }))
                        }
                        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                      />
                    )}

                  {/* Actual Uploaded MP4 Video Stream (Autoplay Muted Loop PlaysInline) */}
                  {!hasError && (
                    <video
                      ref={(el) => {
                        videoRefs.current[video.id] = el
                      }}
                      src={videoSrc}
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload={isInView ? 'auto' : 'metadata'}
                      aria-label={video.title}
                      onLoadedData={() => attemptPlay(video.id)}
                      onCanPlay={() => attemptPlay(video.id)}
                      onPlaying={() =>
                        setPlayingIds((prev) =>
                          prev[video.id] ? prev : { ...prev, [video.id]: true },
                        )
                      }
                      onTimeUpdate={
                        isPlaying
                          ? undefined
                          : (e) => {
                              if (e.currentTarget.currentTime > 0.02) {
                                setPlayingIds((prev) =>
                                  prev[video.id]
                                    ? prev
                                    : { ...prev, [video.id]: true },
                                )
                              }
                            }
                      }
                      onError={() => {
                        // One automatic background retry before surfacing fallback
                        if (retryTick < 1) {
                          setRetryCounts((prev) => ({
                            ...prev,
                            [video.id]: retryTick + 1,
                          }))
                        } else {
                          setErrorIds((prev) => ({ ...prev, [video.id]: true }))
                        }
                      }}
                      className={cn(
                        'relative z-[1] h-full w-full object-cover transition-opacity duration-300',
                        isPlaying ? 'opacity-100' : 'opacity-0',
                      )}
                    />
                  )}

                  {/* Retry Button Only When Video Stream Cannot Play */}
                  {hasError && (
                    <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-black/75 p-3 text-center text-white">
                      <button
                        type="button"
                        onClick={(e) => handleRetryVideo(e, video.id)}
                        className="inline-flex items-center gap-1 rounded-full bg-[#00d26a] px-3 py-1.5 text-[11px] font-semibold text-[#0a0b0d] hover:bg-[#b8ff3b]"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Retry Video</span>
                      </button>
                    </div>
                  )}

                  {/* Subtle Top & Bottom Framing Overlay (no backdrop-blur over moving video texture) */}
                  <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between p-2.5 sm:p-3">
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/70 px-2 py-0.5 font-mono text-[9px] font-medium uppercase tracking-wider text-[#b8ff3b]">
                      <span
                        className={cn(
                          'h-1.5 w-1.5 rounded-full',
                          isPlaying ? 'bg-[#00d26a]' : 'bg-white/60',
                        )}
                      />
                      <span>0{idx + 1}</span>
                    </span>

                    {/* Accessible Sound Control (Center card always reachable, side cards on hover/focus) */}
                    <button
                      type="button"
                      onClick={(e) => handleToggleSound(e, video.id)}
                      aria-label={
                        isMuted
                          ? `Unmute ${video.title}`
                          : `Mute ${video.title}`
                      }
                      className={cn(
                        'pointer-events-auto inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-black/75 text-white transition-[opacity,background-color,border-color,color] hover:border-[#00d26a] hover:bg-[#00d26a] hover:text-[#0a0b0d] sm:h-8 sm:w-8',
                        isCenter
                          ? 'opacity-100'
                          : 'opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100',
                      )}
                    >
                      {isMuted ? (
                        <VolumeX className="h-3.5 w-3.5" />
                      ) : (
                        <Volume2 className="h-3.5 w-3.5 text-[#b8ff3b] group-hover:text-inherit" />
                      )}
                    </button>
                  </div>

                  {/* Minimal Bottom Title Scrim */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-3 pb-3 pt-8 text-left text-white sm:px-3.5 sm:pb-3.5">
                    {isCenter && (
                      <span className="mb-1 inline-block font-mono text-[9px] uppercase tracking-[0.16em] text-[#00d26a]">
                        SHOWCASE
                      </span>
                    )}
                    <p className="line-clamp-2 text-[11px] font-semibold leading-snug sm:text-xs">
                      {video.title}
                    </p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        /* Clean Studio Fallback Stack when 0 active Hero Videos are published */
        <div
          data-hero-fan-deck="true"
          className="relative mt-5 flex h-[300px] w-full items-center justify-center sm:h-[360px]"
        >
          {EMPTY_HERO_SLOTS.map((slot, idx) => {
            const pos = (idx - 2) as SlotPosition
            return (
              <div
                key={slot.code}
                className={cn(
                  'absolute flex aspect-[9/16] w-[150px] flex-col justify-between rounded-[22px] border border-black/[0.08] p-4 shadow-[0_18px_40px_-16px_rgba(10,11,13,0.18)] sm:w-[190px] lg:w-[214px]',
                  slot.tone,
                  SLOT_CLASSES[pos],
                )}
              >
                <span className="font-mono text-[10px] opacity-60">
                  {slot.code}
                </span>
                <div>
                  <span className="mb-2 block h-1.5 w-6 rounded-full bg-[#00d26a]" />
                  <p className="text-xs font-semibold leading-tight sm:text-sm">
                    {slot.label}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Subtle Active Card Selector Dots (comfortable invisible tap area on mobile) */}
      {displayVideos.length > 1 && (
        <div
          className="mt-3 flex items-center justify-center gap-0.5 sm:mt-4 sm:gap-1.5"
          aria-label="Hero showcase slide controls"
        >
          {displayVideos.map((v, idx) => {
            const active = idx === centerIndex
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => handleCardSelect(idx, v.id)}
                aria-label={`Focus video ${idx + 1}: ${v.title}`}
                className="inline-flex h-9 min-w-[28px] items-center justify-center px-1 sm:h-auto sm:min-w-0 sm:p-0"
              >
                <span
                  className={cn(
                    'block h-1.5 rounded-full transition-all duration-300',
                    active
                      ? 'w-6 bg-[#00d26a]'
                      : 'w-1.5 bg-black/20 hover:bg-black/45',
                  )}
                />
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

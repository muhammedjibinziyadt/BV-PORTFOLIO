import {
  getOptimizedImageUrl,
  getResponsiveImageSrcSet,
} from '@/lib/media/imageStorage'
import { cn } from '@/utils/cn'

interface ResponsiveImageProps {
  src: string
  alt: string
  width?: number | null
  height?: number | null
  sizes?: string
  targetWidth?: number
  quality?: number
  priority?: boolean
  useSupabaseTransform?: boolean
  className?: string
}

export function ResponsiveImage({
  src,
  alt,
  width,
  height,
  sizes = '(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw',
  targetWidth = 1200,
  quality = 84,
  priority = false,
  useSupabaseTransform = false,
  className,
}: ResponsiveImageProps) {
  const optimizedSrc = getOptimizedImageUrl(src, {
    width: targetWidth,
    quality,
    useSupabaseTransform,
  })
  const srcSet = getResponsiveImageSrcSet(src, [480, 800, 1200, 1600], {
    quality,
    useSupabaseTransform,
  })

  return (
    <img
      src={optimizedSrc}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      alt={alt}
      width={width ?? undefined}
      height={height ?? undefined}
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      fetchPriority={priority ? 'high' : 'auto'}
      className={cn('block', className)}
    />
  )
}

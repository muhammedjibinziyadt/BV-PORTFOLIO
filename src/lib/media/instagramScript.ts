declare global {
  interface Window {
    instgrm?: {
      Embeds?: {
        process: (target?: HTMLElement) => void
      }
    }
  }
}

let instagramScriptPromise: Promise<void> | null = null

/**
 * Loads Instagram's official embed.js script strictly on demand when an embed
 * container is activated by the visitor, and processes only that container.
 */
export function loadAndProcessInstagramEmbed(
  container: HTMLElement | null,
): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve()
  }

  const processTarget = () => {
    if (window.instgrm?.Embeds?.process) {
      window.instgrm.Embeds.process(container ?? undefined)
    }
  }

  if (window.instgrm?.Embeds?.process) {
    processTarget()
    return Promise.resolve()
  }

  if (!instagramScriptPromise) {
    instagramScriptPromise = new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[src="https://www.instagram.com/embed.js"]',
      )
      if (existing) {
        existing.addEventListener('load', () => resolve(), { once: true })
        existing.addEventListener(
          'error',
          () => reject(new Error('Instagram embed script failed to load')),
          { once: true },
        )
        return
      }

      const script = document.createElement('script')
      script.src = 'https://www.instagram.com/embed.js'
      script.async = true
      script.defer = true
      script.onload = () => resolve()
      script.onerror = () => {
        instagramScriptPromise = null
        reject(new Error('Instagram embed script failed to load'))
      }
      document.body.appendChild(script)
    })
  }

  return instagramScriptPromise.then(() => {
    processTarget()
  })
}

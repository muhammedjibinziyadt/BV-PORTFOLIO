declare global {
  interface Window {
    instgrm?: {
      Embeds?: {
        process: (target?: HTMLElement) => void
      }
    }
  }
}

const INSTAGRAM_EMBED_SCRIPT_SRC = 'https://www.instagram.com/embed.js'

let instagramScriptPromise: Promise<void> | null = null
let processChain: Promise<void> = Promise.resolve()

/**
 * Loads Instagram's official embed.js once (never duplicating <script> tags).
 */
export function ensureInstagramEmbedScript(): Promise<void> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return Promise.resolve()
  }

  if (window.instgrm?.Embeds?.process) {
    return Promise.resolve()
  }

  if (!instagramScriptPromise) {
    instagramScriptPromise = new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>(
        `script[src="${INSTAGRAM_EMBED_SCRIPT_SRC}"]`,
      )
      if (existing) {
        if (window.instgrm?.Embeds?.process) {
          resolve()
          return
        }
        existing.addEventListener('load', () => resolve(), { once: true })
        existing.addEventListener(
          'error',
          () => {
            instagramScriptPromise = null
            reject(new Error('Instagram embed script failed to load'))
          },
          { once: true },
        )
        return
      }

      const script = document.createElement('script')
      script.src = INSTAGRAM_EMBED_SCRIPT_SRC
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

  return instagramScriptPromise
}

/**
 * Mounts official Instagram blockquote markup into an isolated non-React host
 * node so embed.js DOM replacement never collides with React reconciliation,
 * then processes only that container sequentially to prevent bursting embeds.
 */
export function mountAndProcessInstagramEmbed(
  host: HTMLElement,
  permalinkUrl: string,
  options?: { captioned?: boolean },
): void {
  host.replaceChildren()

  const blockquote = document.createElement('blockquote')
  blockquote.className = 'instagram-media'
  const permalinkWithParams = permalinkUrl.includes('?')
    ? permalinkUrl
    : `${permalinkUrl}?utm_source=ig_embed&utm_campaign=loading`
  blockquote.setAttribute('data-instgrm-permalink', permalinkWithParams)
  blockquote.setAttribute('data-instgrm-version', '14')
  if (options?.captioned) {
    blockquote.setAttribute('data-instgrm-captioned', '')
  }

  Object.assign(blockquote.style, {
    background: '#0a0b0d',
    border: '0',
    borderRadius: '14px',
    margin: '0 auto',
    maxWidth: '540px',
    minWidth: '240px',
    padding: '0',
    width: '100%',
  })

  const anchor = document.createElement('a')
  anchor.href = permalinkUrl
  anchor.target = '_blank'
  anchor.rel = 'noopener noreferrer'
  anchor.textContent = 'View this Reel on Instagram'
  anchor.style.cssText =
    'display:block;padding:16px;text-align:center;color:#9ca3af;font-size:12px;text-decoration:underline;'

  blockquote.appendChild(anchor)
  host.appendChild(blockquote)
}

export function loadAndProcessInstagramEmbed(
  container: HTMLElement | null,
): Promise<void> {
  if (typeof window === 'undefined' || !container) {
    return Promise.resolve()
  }

  const task = processChain.then(async () => {
    await ensureInstagramEmbedScript()
    if (!container.isConnected) return
    if (window.instgrm?.Embeds?.process) {
      window.instgrm.Embeds.process(container)
    }
    // Small stagger avoids locking the main thread when scrolling fast through reels
    await new Promise((r) => window.setTimeout(r, 90))
  })

  processChain = task.catch(() => undefined)
  return task
}

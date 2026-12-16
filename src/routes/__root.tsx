import {
  HeadContent,
  Link,
  Outlet,
  Scripts,
  createRootRoute,
  type ErrorComponentProps,
} from '@tanstack/react-router'
import type { ReactNode } from 'react'
import appCss from '@/styles/app.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      {
        httpEquiv: 'Content-Security-Policy',
        content:
          "frame-src 'self' https://www.instagram.com https://www.youtube-nocookie.com https://www.youtube.com https://player.vimeo.com; object-src 'none'; base-uri 'self';",
      },
      { title: 'BETROVERSE — Creative & Digital Agency Showcase' },
      {
        name: 'description',
        content:
          'Betroverse is a creative agency crafting brand identities, digital experiences, motion, and visual storytelling.',
      },
    ],
    links: [
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      {
        rel: 'preconnect',
        href: 'https://fonts.gstatic.com',
        crossOrigin: 'anonymous',
      },
      {
        rel: 'stylesheet',
        href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap',
      },
      { rel: 'stylesheet', href: appCss },
    ],
  }),
  notFoundComponent: RootNotFound,
  errorComponent: RootError,
  component: RootComponent,
})

function RootNotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#fafafb] px-6 text-center text-[#0a0b0d]">
      <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#6b7280]">
        404 &mdash; Page Not Found
      </p>
      <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
        Page unavailable
      </h1>
      <p className="mt-3 max-w-md text-sm text-[#6b7280]">
        The requested route does not exist or has been moved.
      </p>
      <div className="mt-7 flex gap-3">
        <Link
          to="/"
          className="rounded-full bg-[#0a0b0d] px-6 py-3 text-xs font-semibold text-white hover:bg-[#00d26a] hover:text-[#0a0b0d]"
        >
          Back to Home
        </Link>
        <Link
          to="/portfolio"
          className="rounded-full border border-black/15 bg-white px-6 py-3 text-xs font-semibold text-[#0a0b0d]"
        >
          Browse Portfolio
        </Link>
      </div>
    </main>
  )
}

function RootError({ error }: ErrorComponentProps) {
  const message =
    error instanceof Error
      ? error.message
      : 'An unexpected error occurred while loading this page.'

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#fafafb] px-6 text-center text-[#0a0b0d]">
      <p className="font-mono text-xs uppercase tracking-[0.16em] text-red-600">
        Application Error
      </p>
      <h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-4xl">
        Something went wrong
      </h1>
      <p className="mt-3 max-w-md text-xs text-[#6b7280]">{message}</p>
      <Link
        to="/"
        className="mt-7 rounded-full bg-[#0a0b0d] px-6 py-3 text-xs font-semibold text-white hover:bg-[#00d26a] hover:text-[#0a0b0d]"
      >
        Reload Showcase
      </Link>
    </main>
  )
}

function RootComponent() {
  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  )
}

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="min-h-screen bg-[#fafafb] text-[#0a0b0d] antialiased">
        {children}
        <Scripts />
      </body>
    </html>
  )
}

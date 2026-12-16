'use client'

import Link from 'next/link'

export default function RootError({
  error,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  const message =
    error?.message || 'An unexpected error occurred while loading this page.'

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
        href="/"
        className="mt-7 rounded-full bg-[#0a0b0d] px-6 py-3 text-xs font-semibold text-white hover:bg-[#00d26a] hover:text-[#0a0b0d]"
      >
        Reload Showcase
      </Link>
    </main>
  )
}

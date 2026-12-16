import Link from 'next/link'

export default function RootNotFound() {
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
          href="/"
          className="rounded-full bg-[#0a0b0d] px-6 py-3 text-xs font-semibold text-white hover:bg-[#00d26a] hover:text-[#0a0b0d]"
        >
          Back to Home
        </Link>
        <Link
          href="/portfolio"
          className="rounded-full border border-black/15 bg-white px-6 py-3 text-xs font-semibold text-[#0a0b0d]"
        >
          Browse Portfolio
        </Link>
      </div>
    </main>
  )
}

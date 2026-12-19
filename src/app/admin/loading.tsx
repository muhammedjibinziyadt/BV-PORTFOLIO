export default function AdminLoading() {
  return (
    <div className="min-h-screen bg-[#0c0e12] text-neutral-100">
      <div className="border-b border-white/10 bg-[#12151c]/95">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="h-5 w-36 animate-pulse rounded bg-white/10" />
          <div className="h-7 w-24 animate-pulse rounded-lg bg-white/10" />
        </div>
      </div>
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="h-7 w-56 animate-pulse rounded-lg bg-white/10" />
        <div className="mt-2 h-4 w-80 animate-pulse rounded bg-white/5" />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-24 animate-pulse rounded-xl border border-white/10 bg-[#12151c]"
            />
          ))}
        </div>
        <div className="mt-6 h-64 animate-pulse rounded-xl border border-white/10 bg-[#12151c]" />
      </div>
    </div>
  )
}

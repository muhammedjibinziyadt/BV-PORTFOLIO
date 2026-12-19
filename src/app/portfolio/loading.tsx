export default function PublicSectionLoading() {
  return (
    <div className="min-h-screen bg-[#fafafb] text-[#0a0b0d]">
      <div className="border-b border-black/[0.05] bg-[#fafafb]/85">
        <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between px-5 sm:px-8">
          <div className="h-8 w-28 animate-pulse rounded-lg bg-black/10" />
          <div className="hidden gap-5 md:flex">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-4 w-12 animate-pulse rounded bg-black/10" />
            ))}
          </div>
          <div className="h-8 w-24 animate-pulse rounded-full bg-black/10" />
        </div>
      </div>
      <div className="mx-auto max-w-[1320px] px-5 py-14 sm:px-8">
        <div className="h-9 w-64 animate-pulse rounded-xl bg-black/10" />
        <div className="mt-3 h-4 w-96 max-w-full animate-pulse rounded bg-black/5" />
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="aspect-[4/3] animate-pulse rounded-[24px] border border-black/[0.06] bg-white"
            />
          ))}
        </div>
      </div>
    </div>
  )
}

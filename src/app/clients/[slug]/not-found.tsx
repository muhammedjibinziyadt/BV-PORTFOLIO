import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { fetchSiteSettingsFn } from '@/lib/server/public.functions'

export default async function ClientNotFound() {
  const siteSettings = await fetchSiteSettingsFn()

  return (
    <div className="min-h-screen bg-[#fafafb] text-[#0a0b0d]">
      <SiteHeader brandName={siteSettings.brand_name} />
      <main className="mx-auto max-w-xl px-5 py-28 text-center">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#6b7280]">
          404 &mdash; Client Not Found
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight">
          Client portfolio unavailable
        </h1>
        <p className="mt-3 text-sm text-[#6b7280]">
          This client profile may be inactive or moved.
        </p>
        <Link
          href="/clients"
          className="mt-7 inline-flex items-center gap-2 rounded-full bg-[#0a0b0d] px-6 py-3 text-xs font-semibold text-white hover:bg-[#00d26a] hover:text-[#0a0b0d]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>All Betroverse Clients</span>
        </Link>
      </main>
      <SiteFooter siteSettings={siteSettings} />
    </div>
  )
}

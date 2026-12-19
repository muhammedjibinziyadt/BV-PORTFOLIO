import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import { DEFAULT_SITE_SETTINGS } from '@/lib/constants/siteSettings'
import type { SiteSettings } from '@/types/database'

export function SiteFooter({
  siteSettings = DEFAULT_SITE_SETTINGS,
}: {
  siteSettings?: SiteSettings
}) {
  const year = new Date().getFullYear()

  return (
    <footer className="border-t border-black/[0.06] bg-[#fafafb]">
      <div className="mx-auto max-w-[1320px] px-5 py-16 sm:px-8 lg:py-20">
        <div className="grid gap-12 lg:grid-cols-12">
          {/* Brand Statement */}
          <div className="lg:col-span-5">
            <Link href="/" aria-label={siteSettings.brand_name} className="inline-flex items-center">
              <img
                src="/images/betroverse-logo.png"
                alt={siteSettings.brand_name}
                width={266}
                height={121}
                className="h-10 w-auto object-contain"
              />
            </Link>
            <p className="mt-6 text-2xl font-semibold tracking-[-0.02em] text-[#0a0b0d]">
              {siteSettings.tagline}
            </p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#52525b]">
              {siteSettings.agency_description}
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-3 py-1 text-[11px] font-medium text-[#0a0b0d]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
                Available for new commissions
              </span>
              {siteSettings.contact_location && (
                <span className="rounded-full border border-black/10 bg-white px-3 py-1 text-[11px] text-[#6b7280]">
                  {siteSettings.contact_location}
                </span>
              )}
            </div>
          </div>

          {/* Navigation Columns */}
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-7">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#0a0b0d]">
                Showcase
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-[#52525b]">
                <li>
                  <Link href="/" className="transition-colors hover:text-[#0a0b0d]">
                    Home
                  </Link>
                </li>
                <li>
                  <Link
                    href="/portfolio"
                    className="transition-colors hover:text-[#0a0b0d]"
                  >
                    All Works
                  </Link>
                </li>
                <li>
                  <Link
                    href="/#selected-works"
                    prefetch={false}
                    className="transition-colors hover:text-[#0a0b0d]"
                  >
                    Selected Works
                  </Link>
                </li>
                <li>
                  <Link
                    href="/#agency-process"
                    prefetch={false}
                    className="transition-colors hover:text-[#0a0b0d]"
                  >
                    Creative Process
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#0a0b0d]">
                Agency
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-[#52525b]">
                <li>
                  <Link
                    href="/#agency-intro"
                    prefetch={false}
                    className="transition-colors hover:text-[#0a0b0d]"
                  >
                    About Studio
                  </Link>
                </li>
                <li>
                  <Link
                    href="/#contact"
                    prefetch={false}
                    className="transition-colors hover:text-[#0a0b0d]"
                  >
                    Start a Project
                  </Link>
                </li>
                <li>
                  <Link
                    href="/admin"
                    prefetch={false}
                    className="inline-flex items-center gap-1 transition-colors hover:text-[#0a0b0d]"
                  >
                    <span>Admin CMS</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#0a0b0d]">
                Connect
              </p>
              <ul className="mt-4 space-y-2.5 text-sm text-[#52525b]">
                <li>
                  <a
                    href={`mailto:${siteSettings.contact_email}`}
                    className="transition-colors hover:text-[#0a0b0d]"
                  >
                    {siteSettings.contact_email}
                  </a>
                </li>
                {siteSettings.contact_phone && (
                  <li>
                    <a
                      href={`tel:${siteSettings.contact_phone}`}
                      className="transition-colors hover:text-[#0a0b0d]"
                    >
                      {siteSettings.contact_phone}
                    </a>
                  </li>
                )}
                {siteSettings.social_links.map((social) => (
                  <li key={`${social.label}-${social.url}`}>
                    <a
                      href={social.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 transition-colors hover:text-[#0a0b0d]"
                    >
                      <span>{social.label}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-4 border-t border-black/[0.06] pt-6 text-xs text-[#52525b] sm:flex-row sm:items-center">
          <p>
            &copy; {year} {siteSettings.brand_name} Agency. All rights reserved.
          </p>
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#52525b]">
            Crafted with precision
          </p>
        </div>
      </div>
    </footer>
  )
}

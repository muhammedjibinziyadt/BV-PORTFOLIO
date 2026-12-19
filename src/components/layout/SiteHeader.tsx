'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Menu, Shield, X } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/utils/cn'

const NAV_ITEMS = [
  { label: 'Home', to: '/', hash: undefined },
  { label: 'Work', to: '/portfolio', hash: undefined },
  { label: 'Selected', to: '/', hash: 'selected-works' },
  { label: 'Process', to: '/', hash: 'agency-process' },
  { label: 'About', to: '/', hash: 'agency-intro' },
  { label: 'Contact', to: '/', hash: 'contact' },
]

export function SiteHeader({ brandName = 'Betroverse' }: { brandName?: string }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const pathname = usePathname() || '/'

  return (
    <header
      style={{ contain: 'layout style' }}
      className="sticky top-0 z-40 border-b border-black/[0.06] bg-[#fafafb]/96"
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-full focus:bg-[#0a0b0d] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>
      <div className="mx-auto flex h-16 max-w-[1320px] items-center justify-between px-5 sm:px-8">
        {/* Brand Logo */}
        <Link
          href="/"
          aria-label={brandName}
          className="group inline-flex items-center"
        >
          <img
            src="/images/betroverse-logo.png"
            alt={brandName}
            width={266}
            height={121}
            className="h-9 w-auto object-contain transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>

        {/* Desktop Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-7 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.hash === undefined &&
              (item.to === '/'
                ? pathname === '/'
                : pathname.startsWith(item.to))

            return (
              <Link
                key={item.label}
                href={item.hash ? `${item.to}#${item.hash}` : item.to}
                prefetch={item.hash ? false : undefined}
                className={cn(
                  'inline-flex items-center gap-1.5 text-[13px] font-medium transition-colors',
                  isActive
                    ? 'text-[#0a0b0d]'
                    : 'text-[#6b7280] hover:text-[#0a0b0d]',
                )}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full bg-[#00d26a]"
                  />
                )}
                <span>{item.label}</span>
              </Link>
            )
          })}
        </nav>

        {/* Right Utility Actions */}
        <div className="flex items-center gap-2.5">
          <Link
            href="/portfolio"
            className="hidden rounded-full bg-[#0a0b0d] px-4 py-1.5 text-xs font-medium text-white transition-all hover:bg-[#00d26a] hover:text-[#0a0b0d] sm:inline-flex"
          >
            Explore Work
          </Link>
          <Link
            href="/admin"
            prefetch={false}
            title="Admin Studio"
            aria-label="Admin Studio"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-black/10 bg-white text-[#0a0b0d] transition-colors hover:border-black/25 hover:bg-black/[0.03]"
          >
            <Shield className="h-3.5 w-3.5" />
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/10 bg-white text-[#0a0b0d] md:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-t border-black/[0.06] bg-white px-5 py-5 md:hidden">
          <nav className="flex flex-col gap-3">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.label}
                href={item.hash ? `${item.to}#${item.hash}` : item.to}
                prefetch={false}
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium text-[#0a0b0d] hover:bg-[#f3f4f6]"
              >
                <span>{item.label}</span>
                <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
              </Link>
            ))}
            <div className="mt-2 flex items-center gap-2 border-t border-black/[0.06] pt-3">
              <Link
                href="/portfolio"
                onClick={() => setMobileOpen(false)}
                className="flex-1 rounded-full bg-[#0a0b0d] px-4 py-2.5 text-center text-xs font-medium text-white"
              >
                Explore Work
              </Link>
              <Link
                href="/admin"
                prefetch={false}
                onClick={() => setMobileOpen(false)}
                className="rounded-full border border-black/15 px-4 py-2.5 text-xs font-medium text-[#0a0b0d]"
              >
                Admin
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}

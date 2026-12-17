'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import {
  Clapperboard,
  ExternalLink,
  Film,
  FolderKanban,
  Images,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Shield,
  Tags,
  Users,
  X,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { unwrapAction } from '@/lib/server/actionClient'
import { adminSignOutFn } from '@/lib/server/admin.functions'
import { cn } from '@/utils/cn'

interface AdminShellProps {
  adminEmail: string | null
  adminRole?: string | null
  configured: boolean
  children: ReactNode
}

const ADMIN_NAV = [
  { label: 'Overview', to: '/admin', exact: true, icon: LayoutDashboard },
  {
    label: 'Hero Video Manager',
    to: '/admin/hero-videos',
    exact: false,
    icon: Clapperboard,
  },
  { label: 'Client Works', to: '/admin/clients', exact: false, icon: Users },
  {
    label: 'Projects',
    to: '/admin/projects',
    exact: false,
    icon: FolderKanban,
  },
  { label: 'Videos', to: '/admin/videos', exact: false, icon: Film },
  { label: 'Media Library', to: '/admin/media', exact: false, icon: Images },
  { label: 'Categories', to: '/admin/categories', exact: false, icon: Tags },
  { label: 'Site Content', to: '/admin/settings', exact: false, icon: Settings },
]

export function AdminShell({
  adminEmail,
  adminRole,
  configured,
  children,
}: AdminShellProps) {
  const router = useRouter()
  const pathname = usePathname() || '/admin'
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  const handleSignOut = async () => {
    await unwrapAction(adminSignOutFn()).catch(() => undefined)
    router.push('/admin/login')
    router.refresh()
  }

  return (
    <div className="min-h-screen bg-[#0c0e12] text-neutral-100">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#12151c]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              href="/admin"
              className="flex items-center gap-2 text-sm font-semibold text-white"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#00d26a] text-[#0a0b0d]">
                <Shield className="h-3.5 w-3.5" />
              </span>
              <span>Betroverse Admin</span>
            </Link>

            <nav className="hidden items-center gap-1 md:flex">
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon
                const active = item.exact
                  ? pathname === item.to || pathname === '/admin/'
                  : pathname.startsWith(item.to)
                return (
                  <Link
                    key={item.to}
                    href={item.to}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                      active
                        ? 'bg-white/10 text-white'
                        : 'text-neutral-400 hover:bg-white/[0.04] hover:text-white',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </Link>
                )
              })}
            </nav>
          </div>

          <div className="flex items-center gap-2.5">
            {adminEmail && (
              <div className="hidden items-center gap-2 text-xs text-neutral-400 lg:flex">
                <span>{adminEmail}</span>
                {adminRole && (
                  <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#00d26a]">
                    {adminRole}
                  </span>
                )}
              </div>
            )}
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-neutral-200 hover:bg-white/10"
            >
              <span>Public Site</span>
              <ExternalLink className="h-3 w-3" />
            </Link>
            {adminEmail && (
              <button
                type="button"
                onClick={handleSignOut}
                className="hidden items-center gap-1.5 rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-neutral-300 hover:bg-red-500/15 hover:text-red-300 sm:inline-flex"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Toggle admin menu"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-neutral-300 md:hidden"
            >
              {mobileNavOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <div className="border-t border-white/10 bg-[#12151c] px-4 py-3 md:hidden">
            <nav className="flex flex-col gap-1">
              {ADMIN_NAV.map((item) => {
                const Icon = item.icon
                return (
                  <Link
                    key={item.to}
                    href={item.to}
                    onClick={() => setMobileNavOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-neutral-200 hover:bg-white/10"
                  >
                    <Icon className="h-3.5 w-3.5 text-[#00d26a]" />
                    <span>{item.label}</span>
                  </Link>
                )
              })}
              {adminEmail && (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-red-300 hover:bg-red-500/10"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out ({adminEmail})</span>
                </button>
              )}
            </nav>
          </div>
        )}
      </header>

      {!configured && (
        <div className="border-b border-amber-500/25 bg-amber-500/10 px-4 py-3 text-center text-xs text-amber-200">
          Supabase environment variables are not configured. Copy{' '}
          <code className="rounded bg-black/30 px-1.5 py-0.5">.env.example</code>{' '}
          to <code className="rounded bg-black/30 px-1.5 py-0.5">.env.local</code>{' '}
          with{' '}
          <code className="rounded bg-black/30 px-1.5 py-0.5">
            NEXT_PUBLIC_SUPABASE_URL
          </code>{' '}
          and{' '}
          <code className="rounded bg-black/30 px-1.5 py-0.5">
            NEXT_PUBLIC_SUPABASE_ANON_KEY
          </code>
          .
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  )
}

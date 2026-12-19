import type { Metadata } from 'next'
import Link from 'next/link'
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Clapperboard,
  Film,
  Image as ImageIcon,
  Plus,
  Users,
} from 'lucide-react'
import { AdminAuthRequiredCard } from '@/components/admin/AdminFeedback'
import { AdminShell } from '@/components/admin/AdminShell'
import { fetchAdminOverviewState } from '@/lib/server/admin.functions'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Overview — Betroverse Admin',
  robots: { index: false, follow: false },
}

export default async function AdminOverviewPage() {
  const {
    configured,
    authenticated,
    adminEmail,
    adminRole,
    overviewStats,
    recentUploads,
    recentActivities,
  } = await fetchAdminOverviewState()

  if (configured && !authenticated) {
    return (
      <AdminShell adminEmail={null} configured={configured}>
        <AdminAuthRequiredCard />
      </AdminShell>
    )
  }

  const statCards = [
    {
      label: 'Total Clients',
      value: overviewStats.totalClients,
      sub: 'Active showcase clients',
      icon: Users,
      href: '/admin/clients',
    },
    {
      label: 'Published Works',
      value: overviewStats.publishedWorks,
      sub: 'Live in client galleries',
      icon: CheckCircle2,
      href: '/admin/clients',
    },
    {
      label: 'Total Videos',
      value: overviewStats.totalVideos,
      sub: `${overviewStats.clientVideos} client · ${overviewStats.activeHeroVideos} active hero`,
      icon: Film,
      href: '/admin/hero-videos',
    },
    {
      label: 'Posters & Images',
      value: overviewStats.totalImages,
      sub: 'Uploaded creative assets',
      icon: ImageIcon,
      href: '/admin/clients',
    },
  ]

  return (
    <AdminShell
      adminEmail={adminEmail}
      adminRole={adminRole}
      configured={configured}
    >
      {/* Header & Focused Quick Actions */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold text-white">Overview</h1>
          <p className="mt-1 text-xs text-neutral-400">
            Manage homepage Hero videos and client creative works.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/admin/clients?new=1"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#00d26a] px-4 py-2 text-xs font-semibold text-[#0a0b0d] transition-colors hover:bg-[#00e676]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Client Work</span>
          </Link>
          <Link
            href="/admin/hero-videos"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-xs font-medium text-neutral-100 transition-colors hover:bg-white/10"
          >
            <Clapperboard className="h-3.5 w-3.5 text-[#00d26a]" />
            <span>Hero Videos</span>
          </Link>
        </div>
      </div>

      {/* 4 Essential Metrics */}
      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon
          return (
            <Link
              key={card.label}
              href={card.href}
              className="group rounded-xl border border-white/10 bg-[#12151c] p-5 transition-colors hover:border-[#00d26a]/45"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-neutral-400">
                  {card.label}
                </p>
                <Icon className="h-4 w-4 text-[#00d26a]" />
              </div>
              <p className="mt-3 text-3xl font-semibold tracking-tight text-white">
                {card.value}
              </p>
              <p className="mt-1 text-[11px] text-neutral-500 group-hover:text-neutral-400">
                {card.sub}
              </p>
            </Link>
          )
        })}
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Recent Uploads */}
        <section className="rounded-xl border border-white/10 bg-[#12151c] p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Recent Uploads</h2>
            <Link
              href="/admin/clients"
              className="text-xs font-medium text-[#00d26a] hover:underline"
            >
              Open Client Works &rarr;
            </Link>
          </div>

          {recentUploads.length > 0 ? (
            <ul className="mt-4 divide-y divide-white/5">
              {recentUploads.map((item) => {
                const isLive =
                  item.status === 'published' || item.status === 'active'
                return (
                  <li
                    key={`${item.kind}-${item.id}`}
                    className="flex items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/10 bg-[#0c0e12]">
                        {item.thumbnailUrl ? (
                          <img
                            src={item.thumbnailUrl}
                            alt={item.title}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover"
                          />
                        ) : item.kind === 'image' ? (
                          <ImageIcon className="h-4 w-4 text-neutral-500" />
                        ) : (
                          <Film className="h-4 w-4 text-[#00d26a]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <Link
                          href={item.href}
                          className="block truncate font-medium text-white hover:text-[#00d26a]"
                        >
                          {item.title}
                        </Link>
                        <p className="mt-0.5 truncate text-[11px] text-neutral-500">
                          {item.clientName ?? 'Client'} &bull;{' '}
                          {item.kind === 'hero_video'
                            ? 'Hero Video'
                            : item.kind === 'video'
                              ? 'Client Video'
                              : 'Poster / Image'}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium capitalize ${
                          isLive
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        {item.status}
                      </span>
                      <Link
                        href={item.href}
                        className="rounded-md border border-white/10 p-1.5 text-neutral-300 hover:bg-white/10"
                        title="Manage upload"
                      >
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <div className="mt-6 rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-neutral-400">
              {configured
                ? 'No uploads yet. Use Add Client Work or Hero Videos above to get started.'
                : 'Configure MONGODB_URI in .env.local or Vercel to view live uploads.'}
            </div>
          )}
        </section>

        {/* Recent Activity */}
        <section className="rounded-xl border border-white/10 bg-[#12151c] p-5 sm:p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Activity className="h-4 w-4 text-[#00d26a]" />
              <span>Recent Activity</span>
            </h2>
          </div>

          {recentActivities.length > 0 ? (
            <ul className="mt-4 divide-y divide-white/5">
              {recentActivities.map((item) => (
                <li key={item.id} className="py-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#00d26a]">
                      {item.action}
                    </span>
                    <span className="text-[10px] text-neutral-500">
                      {new Date(item.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1 truncate font-medium text-neutral-200">
                    {item.entity_label}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-6 rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-neutral-400">
              No recent activity recorded yet.
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  )
}

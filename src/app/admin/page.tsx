import type { Metadata } from 'next'
import Link from 'next/link'
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Clapperboard,
  FileEdit,
  FolderKanban,
  Images,
  Plus,
  Settings,
  Star,
  Tags,
  Users,
} from 'lucide-react'
import { AdminAuthRequiredCard } from '@/components/admin/AdminFeedback'
import { AdminShell } from '@/components/admin/AdminShell'
import { fetchAdminOverviewState } from '@/lib/server/admin.functions'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Dashboard — Betroverse Admin',
  robots: { index: false, follow: false },
}

export default async function AdminOverviewPage() {
  const {
    configured,
    authenticated,
    adminEmail,
    adminRole,
    metrics,
    recentProjects,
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
      label: 'Total Projects',
      value: metrics.totalProjects,
      sub: `${metrics.archivedProjects} archived`,
      icon: FolderKanban,
    },
    {
      label: 'Published Projects',
      value: metrics.publishedProjects,
      sub: 'Live on public showcase',
      icon: CheckCircle2,
    },
    {
      label: 'Draft Projects',
      value: metrics.draftProjects,
      sub: 'Awaiting publish',
      icon: FileEdit,
    },
    {
      label: 'Featured Projects',
      value: metrics.featuredProjects,
      sub: 'Highlighted on Home',
      icon: Star,
    },
    {
      label: 'Total Categories',
      value: metrics.totalCategories,
      sub: `${metrics.activeCategories} active`,
      icon: Tags,
    },
  ]

  return (
    <AdminShell
      adminEmail={adminEmail}
      adminRole={adminRole}
      configured={configured}
    >
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold text-white">
            Dashboard Overview
          </h1>
          <p className="mt-1 text-xs text-neutral-400">
            Real-time snapshot of Betroverse portfolio content, categories, and
            studio activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/hero-videos"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00d26a] px-4 py-2 text-xs font-semibold text-[#0a0b0d]"
          >
            <Clapperboard className="h-3.5 w-3.5" />
            <span>Hero Video Manager</span>
          </Link>
          <Link
            href="/admin/clients"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-medium text-neutral-200 hover:bg-white/10"
          >
            <Users className="h-3.5 w-3.5" />
            <span>Client Works</span>
          </Link>
          <Link
            href="/admin/projects"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-medium text-neutral-200 hover:bg-white/10"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Manage Projects</span>
          </Link>
          <Link
            href="/admin/media"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-medium text-neutral-200 hover:bg-white/10"
          >
            <Images className="h-3.5 w-3.5" />
            <span>Media Library</span>
          </Link>
          <Link
            href="/admin/settings"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-medium text-neutral-200 hover:bg-white/10"
          >
            <Settings className="h-3.5 w-3.5" />
            <span>Site Content</span>
          </Link>
        </div>
      </div>

      <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {statCards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.label}
              className="rounded-xl border border-white/10 bg-[#12151c] p-5"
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
              <p className="mt-1 text-[11px] text-neutral-500">{card.sub}</p>
            </div>
          )
        })}
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-white/10 bg-[#12151c] p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">Recent Projects</h2>
            <Link
              href="/admin/projects"
              className="text-xs font-medium text-[#00d26a] hover:underline"
            >
              View All &rarr;
            </Link>
          </div>

          {recentProjects.length > 0 ? (
            <ul className="mt-4 divide-y divide-white/5">
              {recentProjects.map((project) => (
                <li
                  key={project.id}
                  className="flex items-center justify-between gap-3 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/admin/projects/${project.id}`}
                        className="truncate font-medium text-white hover:text-[#00d26a]"
                      >
                        {project.title}
                      </Link>
                      {project.featured && (
                        <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-neutral-500">
                      {project.category?.name ?? 'Uncategorized'} &bull;{' '}
                      {project.media.length} media item(s)
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
                        project.status === 'published'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : project.status === 'draft'
                            ? 'bg-amber-500/15 text-amber-300'
                            : 'bg-neutral-500/20 text-neutral-400'
                      }`}
                    >
                      {project.status}
                    </span>
                    <Link
                      href={`/admin/projects/${project.id}`}
                      className="rounded-md border border-white/10 p-1.5 text-neutral-300 hover:bg-white/10"
                      title="Edit project"
                    >
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-6 rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-neutral-400">
              {configured
                ? 'No projects in MongoDB yet. Head to Projects to create your first case study.'
                : 'Configure MONGODB_URI in .env.local or Vercel to display live project records.'}
            </div>
          )}
        </section>

        <section className="rounded-xl border border-white/10 bg-[#12151c] p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Activity className="h-4 w-4 text-[#00d26a]" />
              <span>Recent Activities</span>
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
                  {item.actor_email && (
                    <p className="text-[11px] text-neutral-500">
                      by {item.actor_email}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-6 rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-neutral-400">
              No activity logged yet. Creating, publishing, or editing projects,
              categories, media, or site settings records activity here.
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  )
}

import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  Globe,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  AdminAuthRequiredCard,
  AdminToast,
  ConfirmDialog,
  type ToastMessage,
} from '@/components/admin/AdminFeedback'
import { AdminShell } from '@/components/admin/AdminShell'
import {
  adminCreateProjectFn,
  adminDeleteProjectFn,
  adminReorderProjectsFn,
  adminUpdateProjectFn,
  fetchAdminDashboardState,
} from '@/lib/server/admin.functions'
import type { ProjectStatus, ProjectWithRelations } from '@/types/database'
import { slugify } from '@/utils/slug'

export const Route = createFileRoute('/admin/projects/')({
  loader: () => fetchAdminDashboardState(),
  head: () => ({
    meta: [{ title: 'Projects — Betroverse Admin' }, { name: 'robots', content: 'noindex, nofollow' }],
  }),
  component: AdminProjectsPage,
})

const PAGE_SIZE = 8

function AdminProjectsPage() {
  const {
    configured,
    authenticated,
    adminEmail,
    adminRole,
    projects,
    categories,
  } = Route.useLoaderData()
  const router = useRouter()

  const [showCreate, setShowCreate] = useState(false)
  const [title, setTitle] = useState('')
  const [slug, setSlug] = useState('')
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false)
  const [clientName, setClientName] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [projectType, setProjectType] = useState('')
  const [description, setDescription] = useState('')
  const [createFeatured, setCreateFeatured] = useState(false)
  const [createStatus, setCreateStatus] = useState<ProjectStatus>('draft')

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [featuredOnly, setFeaturedOnly] = useState(false)
  const [page, setPage] = useState(1)

  const [busyId, setBusyId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<ProjectWithRelations | null>(
    null,
  )
  const [toast, setToast] = useState<ToastMessage | null>(null)

  const notify = (type: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), type, text })
  }

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return projects.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false
      if (categoryFilter !== 'all' && p.category_id !== categoryFilter) {
        return false
      }
      if (featuredOnly && !p.featured) return false
      if (q) {
        const hay = [p.title, p.slug, p.client_name, p.project_type]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [projects, searchQuery, statusFilter, categoryFilter, featuredOnly])

  const totalPages = Math.max(1, Math.ceil(filteredProjects.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const paginatedProjects = filteredProjects.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  )

  if (configured && !authenticated) {
    return (
      <AdminShell adminEmail={null} configured={configured}>
        <AdminAuthRequiredCard />
      </AdminShell>
    )
  }

  const handleTitleChange = (val: string) => {
    setTitle(val)
    if (!slugManuallyEdited) {
      setSlug(slugify(val))
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusyId('create')
    try {
      const created = await adminCreateProjectFn({
        data: {
          title,
          slug: slug.trim() || undefined,
          client_name: clientName.trim() || null,
          category_id: categoryId || null,
          project_type: projectType.trim() || null,
          description: description.trim() || null,
          featured: createFeatured,
          display_order: projects.length,
          status: createStatus,
        },
      })
      notify('success', `Project "${created.title}" created.`)
      setTitle('')
      setSlug('')
      setSlugManuallyEdited(false)
      setClientName('')
      setCategoryId('')
      setProjectType('')
      setDescription('')
      setCreateFeatured(false)
      setCreateStatus('draft')
      setShowCreate(false)
      await router.navigate({
        to: '/admin/projects/$id',
        params: { id: created.id },
      })
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to create project.',
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleMove = async (project: ProjectWithRelations, direction: -1 | 1) => {
    const index = projects.findIndex((p) => p.id === project.id)
    const target = index + direction
    if (index < 0 || target < 0 || target >= projects.length) return
    const nextOrder = [...projects]
    const [moved] = nextOrder.splice(index, 1)
    nextOrder.splice(target, 0, moved)

    setBusyId(moved.id)
    try {
      await adminReorderProjectsFn({ data: nextOrder.map((p) => p.id) })
      notify('success', 'Project display order updated.')
      await router.invalidate()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to reorder projects.',
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleToggleFeatured = async (project: ProjectWithRelations) => {
    setBusyId(project.id)
    try {
      await adminUpdateProjectFn({
        data: { id: project.id, data: { featured: !project.featured } },
      })
      notify(
        'success',
        project.featured
          ? `Removed "${project.title}" from featured.`
          : `Marked "${project.title}" as featured.`,
      )
      await router.invalidate()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to update featured state.',
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleTogglePublish = async (project: ProjectWithRelations) => {
    const nextStatus: ProjectStatus =
      project.status === 'published' ? 'draft' : 'published'
    setBusyId(project.id)
    try {
      await adminUpdateProjectFn({
        data: { id: project.id, data: { status: nextStatus } },
      })
      notify(
        'success',
        nextStatus === 'published'
          ? `Published "${project.title}" to public showcase.`
          : `Unpublished "${project.title}" (saved as draft).`,
      )
      await router.invalidate()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to change publish status.',
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setBusyId(deleteTarget.id)
    try {
      await adminDeleteProjectFn({
        data: { id: deleteTarget.id, label: deleteTarget.title },
      })
      notify('success', `Deleted "${deleteTarget.title}".`)
      setDeleteTarget(null)
      await router.invalidate()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to delete project.',
      )
    } finally {
      setBusyId(null)
    }
  }

  return (
    <AdminShell
      adminEmail={adminEmail}
      adminRole={adminRole}
      configured={configured}
    >
      <AdminToast toast={toast} onDismiss={() => setToast(null)} />

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold text-white">
            Portfolio Projects
          </h1>
          <p className="mt-1 text-xs text-neutral-400">
            Create, edit, publish, feature, reorder, and preview case studies.
          </p>
        </div>

        <button
          type="button"
          disabled={!configured}
          onClick={() => setShowCreate((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#00d26a] px-4 py-2 text-xs font-semibold text-[#0a0b0d] disabled:opacity-40"
        >
          <Plus className="h-4 w-4" />
          <span>{showCreate ? 'Close Form' : 'New Project'}</span>
        </button>
      </div>

      {/* Create New Project Drawer */}
      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="mt-6 space-y-4 rounded-xl border border-white/10 bg-[#12151c] p-6"
        >
          <h2 className="text-sm font-semibold text-white">
            Create New Project
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="block text-xs text-neutral-300">Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
                placeholder="e.g. Aura Visual Identity"
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-300">
                SEO Slug *
              </label>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => {
                  setSlugManuallyEdited(true)
                  setSlug(e.target.value)
                }}
                placeholder="aura-visual-identity"
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 font-mono text-xs text-white focus:border-[#00d26a] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-300">Client</label>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="Client name"
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-300">Category</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
              >
                <option value="">Uncategorized</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-neutral-300">
                Project Type
              </label>
              <input
                type="text"
                value={projectType}
                onChange={(e) => setProjectType(e.target.value)}
                placeholder="e.g. Branding, Campaign"
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-300">
                Initial Status
              </label>
              <select
                value={createStatus}
                onChange={(e) =>
                  setCreateStatus(e.target.value as ProjectStatus)
                }
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs text-neutral-300">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Project summary, creative direction, and outcomes..."
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="flex items-center gap-2 text-xs text-neutral-300">
              <input
                type="checkbox"
                checked={createFeatured}
                onChange={(e) => setCreateFeatured(e.target.checked)}
                className="rounded border-white/20 bg-[#0c0e12]"
              />
              <span>Mark as Featured Project</span>
            </label>

            <button
              type="submit"
              disabled={busyId === 'create'}
              className="rounded-lg bg-[#00d26a] px-5 py-2 text-xs font-semibold text-[#0a0b0d] disabled:opacity-50"
            >
              {busyId === 'create'
                ? 'Creating...'
                : 'Create & Open Media Editor'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="mt-6 flex flex-col gap-3 rounded-xl border border-white/10 bg-[#12151c] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setPage(1)
            }}
            placeholder="Search by title, slug, or client..."
            className="w-full rounded-lg border border-white/10 bg-[#0c0e12] py-2 pl-9 pr-3 text-xs text-white placeholder:text-neutral-500 focus:border-[#00d26a] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | ProjectStatus)
              setPage(1)
            }}
            className="rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value)
              setPage(1)
            }}
            className="rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
          >
            <option value="all">All Categories</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-neutral-300">
            <input
              type="checkbox"
              checked={featuredOnly}
              onChange={(e) => {
                setFeaturedOnly(e.target.checked)
                setPage(1)
              }}
            />
            <span>Featured Only</span>
          </label>
        </div>
      </div>

      {/* Projects Table */}
      <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-[#12151c]">
        {paginatedProjects.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 bg-white/[0.02] text-neutral-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Order</th>
                  <th className="px-4 py-3 font-medium">Project</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Featured</th>
                  <th className="px-4 py-3 font-medium">Media</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {paginatedProjects.map((project) => {
                  const globalIdx = projects.findIndex((p) => p.id === project.id)
                  return (
                    <tr key={project.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={globalIdx === 0 || busyId === project.id}
                            onClick={() => handleMove(project, -1)}
                            aria-label="Move project up"
                            className="rounded p-1 text-neutral-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={
                              globalIdx === projects.length - 1 ||
                              busyId === project.id
                            }
                            onClick={() => handleMove(project, 1)}
                            aria-label="Move project down"
                            className="rounded p-1 text-neutral-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {project.thumbnail_url ? (
                            <img
                              src={project.thumbnail_url}
                              alt={project.title}
                              className="h-9 w-9 shrink-0 rounded-md object-cover"
                            />
                          ) : (
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-white/5 font-mono text-[10px] text-neutral-500">
                              IMG
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="truncate font-medium text-white">
                              {project.title}
                            </p>
                            <p className="truncate text-[11px] text-neutral-500">
                              {project.client_name || project.slug}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-neutral-300">
                        {project.category?.name ?? '—'}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          disabled={busyId === project.id}
                          onClick={() => handleTogglePublish(project)}
                          title="Click to toggle Published / Draft"
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium transition-opacity hover:opacity-80 ${
                            project.status === 'published'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : project.status === 'draft'
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'bg-neutral-500/20 text-neutral-400'
                          }`}
                        >
                          <Globe className="h-2.5 w-2.5" />
                          <span>{project.status}</span>
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          disabled={busyId === project.id}
                          onClick={() => handleToggleFeatured(project)}
                          aria-label="Toggle featured"
                          className={`rounded-md p-1.5 transition-colors ${
                            project.featured
                              ? 'bg-amber-400/15 text-amber-300'
                              : 'text-neutral-500 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <Star
                            className={`h-3.5 w-3.5 ${
                              project.featured ? 'fill-current' : ''
                            }`}
                          />
                        </button>
                      </td>
                      <td className="px-4 py-3 text-neutral-400">
                        {project.media.length}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to="/portfolio/$slug"
                            params={{ slug: project.slug }}
                            search={{ preview: true }}
                            className="rounded-lg border border-white/10 p-1.5 text-neutral-300 hover:bg-white/10"
                            title="Preview Project"
                          >
                            {project.status === 'published' ? (
                              <ExternalLink className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </Link>
                          <Link
                            to="/admin/projects/$id"
                            params={{ id: project.id }}
                            className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 font-medium text-white hover:bg-white/15"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Edit</span>
                          </Link>
                          <button
                            type="button"
                            disabled={busyId === project.id}
                            onClick={() => setDeleteTarget(project)}
                            aria-label={`Delete ${project.title}`}
                            className="rounded-lg border border-red-500/20 p-1.5 text-red-400 hover:bg-red-500/15"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center text-xs text-neutral-400">
            {configured
              ? 'No projects match your current filters.'
              : 'Connect Supabase in .env to view and manage projects.'}
          </div>
        )}
      </div>

      {/* Pagination Controls */}
      {filteredProjects.length > PAGE_SIZE && (
        <div className="mt-4 flex items-center justify-between text-xs text-neutral-400">
          <span>
            Showing {(currentPage - 1) * PAGE_SIZE + 1}–
            {Math.min(currentPage * PAGE_SIZE, filteredProjects.length)} of{' '}
            {filteredProjects.length} projects
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-1.5 disabled:opacity-30"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Prev</span>
            </button>
            <span className="px-2">
              {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-1.5 disabled:opacity-30"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.title ?? ''}"?`}
        description="This permanently removes the project and its database media entries. This action cannot be undone."
        confirmLabel="Delete Project"
        busy={Boolean(deleteTarget && busyId === deleteTarget.id)}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminShell>
  )
}

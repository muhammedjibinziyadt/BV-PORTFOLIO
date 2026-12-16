'use client'

import { useRouter } from 'next/navigation'
import {
  ArrowDown,
  ArrowUp,
  Check,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  AdminAuthRequiredCard,
  AdminToast,
  ConfirmDialog,
  type ToastMessage,
} from '@/components/admin/AdminFeedback'
import { AdminShell } from '@/components/admin/AdminShell'
import { unwrapAction } from '@/lib/server/actionClient'
import {
  adminCreateCategoryFn,
  adminDeleteCategoryFn,
  adminReorderCategoriesFn,
  adminUpdateCategoryFn,
  type AdminCategoriesState,
} from '@/lib/server/admin.functions'
import type { CategoryStatus, CategoryWithProjectCount } from '@/types/database'
import { slugify } from '@/utils/slug'

const SUGGESTED_CATEGORIES = [
  'Graphic Design',
  'Posters',
  'Branding',
  'Social Media',
  'Motion Graphics',
  'Video Production',
  'Campaigns',
  'Other Creative Works',
]

export function AdminCategoriesClient({
  initialData,
}: {
  initialData: AdminCategoriesState
}) {
  const { configured, authenticated, adminEmail, adminRole, categories } =
    initialData
  const router = useRouter()

  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [description, setDescription] = useState('')
  const [searchQuery, setSearchQuery] = useState('')

  const [editingId, setEditingId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editSlug, setEditSlug] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [editStatus, setEditStatus] = useState<CategoryStatus>('active')

  const [deleteTarget, setDeleteTarget] =
    useState<CategoryWithProjectCount | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [toast, setToast] = useState<ToastMessage | null>(null)

  const notify = (type: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), type, text })
  }

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return categories
    return categories.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        (c.description ?? '').toLowerCase().includes(q),
    )
  }, [categories, searchQuery])

  if (configured && !authenticated) {
    return (
      <AdminShell adminEmail={null} configured={configured}>
        <AdminAuthRequiredCard />
      </AdminShell>
    )
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusyId('create')
    try {
      const created = await unwrapAction(
        adminCreateCategoryFn({
          data: {
            name,
            slug: slug.trim() || undefined,
            description: description.trim() || null,
            display_order: categories.length,
            status: 'active',
          },
        }),
      )
      notify('success', `Category "${created.name}" created.`)
      setName('')
      setSlug('')
      setDescription('')
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to create category.',
      )
    } finally {
      setBusyId(null)
    }
  }

  const startEdit = (cat: CategoryWithProjectCount) => {
    setEditingId(cat.id)
    setEditName(cat.name)
    setEditSlug(cat.slug)
    setEditDesc(cat.description ?? '')
    setEditStatus(cat.status)
  }

  const saveEdit = async (id: string) => {
    setBusyId(id)
    try {
      await unwrapAction(
        adminUpdateCategoryFn({
          data: {
            id,
            data: {
              name: editName,
              slug: editSlug,
              description: editDesc.trim() || null,
              status: editStatus,
            },
          },
        }),
      )
      setEditingId(null)
      notify('success', 'Category updated.')
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to update category.',
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleToggleStatus = async (category: CategoryWithProjectCount) => {
    setBusyId(category.id)
    try {
      await unwrapAction(
        adminUpdateCategoryFn({
          data: {
            id: category.id,
            data: {
              status: category.status === 'active' ? 'inactive' : 'active',
            },
          },
        }),
      )
      notify(
        'success',
        `Category "${category.name}" marked ${
          category.status === 'active' ? 'inactive' : 'active'
        }.`,
      )
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to change status.',
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleMove = async (cat: CategoryWithProjectCount, dir: -1 | 1) => {
    const index = categories.findIndex((c) => c.id === cat.id)
    const target = index + dir
    if (index < 0 || target < 0 || target >= categories.length) return
    const next = [...categories]
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)
    setBusyId(moved.id)
    try {
      await unwrapAction(
        adminReorderCategoriesFn({ data: next.map((c) => c.id) }),
      )
      notify('success', 'Category order updated.')
      router.refresh()
    } finally {
      setBusyId(null)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setBusyId(deleteTarget.id)
    try {
      await unwrapAction(
        adminDeleteCategoryFn({
          data: {
            id: deleteTarget.id,
            detachProjects: deleteTarget.project_count > 0,
            label: deleteTarget.name,
          },
        }),
      )
      notify('success', `Category "${deleteTarget.name}" deleted.`)
      setDeleteTarget(null)
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to delete category.',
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

      <div>
        <h1 className="text-xl font-semibold text-white">Categories</h1>
        <p className="mt-1 text-xs text-neutral-400">
          Manage discipline categories, display order, active visibility, and
          project relationships.
        </p>
      </div>

      {/* Create Form + Suggested Presets */}
      <form
        onSubmit={handleCreate}
        className="mt-6 space-y-4 rounded-xl border border-white/10 bg-[#12151c] p-5"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] text-neutral-400">
            Quick-fill suggestions:
          </span>
          {SUGGESTED_CATEGORIES.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => {
                setName(suggestion)
                setSlug(slugify(suggestion))
              }}
              className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] text-neutral-300 hover:border-[#00d26a] hover:text-white"
            >
              + {suggestion}
            </button>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs text-neutral-300">
              Category Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setSlug(slugify(e.target.value))
              }}
              placeholder="e.g. Brand Identity"
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-300">Slug</label>
            <input
              type="text"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="brand-identity"
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 font-mono text-xs text-white focus:border-[#00d26a] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-300">
              Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short discipline summary"
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              disabled={!configured || busyId === 'create'}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#00d26a] px-4 py-2 text-xs font-semibold text-[#0a0b0d] disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
              <span>Add Category</span>
            </button>
          </div>
        </div>
      </form>

      {/* Search */}
      <div className="mt-6 flex items-center justify-between gap-4">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search categories..."
            className="w-full rounded-lg border border-white/10 bg-[#12151c] py-2 pl-9 pr-3 text-xs text-white"
          />
        </div>
        <span className="text-xs text-neutral-500">
          {filtered.length} categor{filtered.length === 1 ? 'y' : 'ies'}
        </span>
      </div>

      {/* Table */}
      <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-[#12151c]">
        {filtered.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 bg-white/[0.02] text-neutral-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Order</th>
                  <th className="px-4 py-3 font-medium">Name &amp; Description</th>
                  <th className="px-4 py-3 font-medium">Slug</th>
                  <th className="px-4 py-3 font-medium">Projects</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filtered.map((cat) => {
                  const globalIdx = categories.findIndex((c) => c.id === cat.id)
                  const isEditing = editingId === cat.id

                  return (
                    <tr key={cat.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={globalIdx === 0 || busyId === cat.id}
                            onClick={() => handleMove(cat, -1)}
                            className="rounded p-1 text-neutral-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={
                              globalIdx === categories.length - 1 ||
                              busyId === cat.id
                            }
                            onClick={() => handleMove(cat, 1)}
                            className="rounded p-1 text-neutral-400 hover:bg-white/10 hover:text-white disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        {isEditing ? (
                          <div className="space-y-1.5">
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="w-full rounded border border-white/15 bg-[#0c0e12] px-2 py-1 text-xs text-white"
                            />
                            <input
                              type="text"
                              value={editDesc}
                              onChange={(e) => setEditDesc(e.target.value)}
                              placeholder="Description"
                              className="w-full rounded border border-white/15 bg-[#0c0e12] px-2 py-1 text-xs text-neutral-300"
                            />
                          </div>
                        ) : (
                          <div>
                            <p className="font-medium text-white">{cat.name}</p>
                            {cat.description && (
                              <p className="mt-0.5 text-[11px] text-neutral-500">
                                {cat.description}
                              </p>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3 font-mono text-[11px] text-neutral-400">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editSlug}
                            onChange={(e) => setEditSlug(e.target.value)}
                            className="w-full rounded border border-white/15 bg-[#0c0e12] px-2 py-1 font-mono text-xs text-white"
                          />
                        ) : (
                          cat.slug
                        )}
                      </td>

                      <td className="px-4 py-3 text-neutral-300">
                        {cat.project_count}
                      </td>

                      <td className="px-4 py-3">
                        {isEditing ? (
                          <select
                            value={editStatus}
                            onChange={(e) =>
                              setEditStatus(e.target.value as CategoryStatus)
                            }
                            className="rounded border border-white/15 bg-[#0c0e12] px-2 py-1 text-xs text-white"
                          >
                            <option value="active">active</option>
                            <option value="inactive">inactive</option>
                          </select>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === cat.id}
                            onClick={() => handleToggleStatus(cat)}
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              cat.status === 'active'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-neutral-500/20 text-neutral-400'
                            }`}
                          >
                            {cat.status}
                          </button>
                        )}
                      </td>

                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {isEditing ? (
                            <>
                              <button
                                type="button"
                                disabled={busyId === cat.id}
                                onClick={() => saveEdit(cat.id)}
                                className="rounded-lg bg-[#00d26a] p-1.5 text-[#0a0b0d]"
                                title="Save"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="rounded-lg border border-white/10 p-1.5 text-neutral-300"
                                title="Cancel"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => startEdit(cat)}
                              className="rounded-lg border border-white/10 p-1.5 text-neutral-300 hover:bg-white/10"
                              title="Edit category"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyId === cat.id}
                            onClick={() => setDeleteTarget(cat)}
                            className="rounded-lg border border-red-500/20 p-1.5 text-red-400 hover:bg-red-500/15"
                            title="Delete category"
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
          <div className="p-10 text-center text-xs text-neutral-400">
            No categories found.
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.name ?? ''}"?`}
        description={
          deleteTarget && deleteTarget.project_count > 0
            ? `This category is currently assigned to ${deleteTarget.project_count} project(s). Confirming will detach those projects (marking them Uncategorized) and delete the category.`
            : 'This permanently deletes the category from the database.'
        }
        confirmLabel={
          deleteTarget && deleteTarget.project_count > 0
            ? 'Detach Projects & Delete'
            : 'Delete Category'
        }
        busy={Boolean(deleteTarget && busyId === deleteTarget.id)}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminShell>
  )
}

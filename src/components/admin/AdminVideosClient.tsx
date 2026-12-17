'use client'

import { useRouter } from 'next/navigation'
import {
  ArrowDown,
  ArrowUp,
  Check,
  ExternalLink,
  Eye,
  Film,
  Globe,
  ImagePlus,
  Pencil,
  Plus,
  Search,
  Star,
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
import { VideoEmbedPlayer } from '@/components/portfolio/VideoEmbedPlayer'
import { uploadProjectImageToStorage } from '@/lib/media/imageStorage'
import {
  getVideoProviderLabel,
  parseVideoEmbedUrl,
  type ParsedVideoEmbed,
} from '@/lib/media/videoEmbed'
import { unwrapAction } from '@/lib/server/actionClient'
import {
  adminAddVideoEmbedFn,
  adminDeleteMediaFn,
  adminUpdateMediaFn,
  type AdminVideosState,
} from '@/lib/server/admin.functions'
import type { ProjectMediaWithProject } from '@/lib/services/media.service'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import type { EmbedProvider, MediaPublishStatus } from '@/types/database'

export function AdminVideosClient({
  initialData,
}: {
  initialData: AdminVideosState
}) {
  const {
    configured,
    authenticated,
    adminEmail,
    adminRole,
    videos,
    projects,
    categories,
  } = initialData
  const router = useRouter()

  const [showCreate, setShowCreate] = useState(true)
  const [projectId, setProjectId] = useState(projects[0]?.id ?? '')
  const [videoUrl, setVideoUrl] = useState('')
  const [detected, setDetected] = useState<ParsedVideoEmbed | null>(null)
  const [urlError, setUrlError] = useState<string | null>(null)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [thumbnailUrl, setThumbnailUrl] = useState('')
  const [uploadingThumb, setUploadingThumb] = useState(false)
  const [featured, setFeatured] = useState(false)
  const [displayOrder, setDisplayOrder] = useState(videos.length)
  const [status, setStatus] = useState<MediaPublishStatus>('published')

  // Filters
  const [searchQuery, setSearchQuery] = useState('')
  const [providerFilter, setProviderFilter] = useState<'all' | EmbedProvider>(
    'all',
  )
  const [statusFilter, setStatusFilter] = useState<'all' | MediaPublishStatus>(
    'all',
  )
  const [categoryFilter, setCategoryFilter] = useState<string>('all')

  // Preview & Editing
  const [previewVideo, setPreviewVideo] =
    useState<ProjectMediaWithProject | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editUrl, setEditUrl] = useState('')
  const [editCategoryId, setEditCategoryId] = useState('')
  const [editThumb, setEditThumb] = useState('')
  const [editStatus, setEditStatus] = useState<MediaPublishStatus>('published')
  const [editFeatured, setEditFeatured] = useState(false)

  const [deleteTarget, setDeleteTarget] =
    useState<ProjectMediaWithProject | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [toast, setToast] = useState<ToastMessage | null>(null)

  const notify = (type: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), type, text })
  }

  const filteredVideos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return videos.filter((v) => {
      if (providerFilter !== 'all' && v.embed_provider !== providerFilter) {
        return false
      }
      if (statusFilter !== 'all' && v.status !== statusFilter) return false
      if (categoryFilter !== 'all' && v.category_id !== categoryFilter) {
        return false
      }
      if (q) {
        const hay = [
          v.title,
          v.description,
          v.caption,
          v.media_url,
          v.project?.title,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [videos, searchQuery, providerFilter, statusFilter, categoryFilter])

  if (configured && !authenticated) {
    return (
      <AdminShell adminEmail={null} configured={configured}>
        <AdminAuthRequiredCard />
      </AdminShell>
    )
  }

  const handleUrlChange = (raw: string) => {
    setVideoUrl(raw)
    if (!raw.trim()) {
      setDetected(null)
      setUrlError(null)
      return
    }
    try {
      const parsed = parseVideoEmbedUrl(
        raw,
        thumbnailUrl.trim() ? thumbnailUrl.trim() : null,
      )
      setDetected(parsed)
      setUrlError(null)
    } catch (err) {
      setDetected(null)
      setUrlError(err instanceof Error ? err.message : 'Invalid video URL.')
    }
  }

  const handleThumbnailUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    onDone: (url: string) => void,
  ) => {
    const file = e.target.files?.[0]
    if (!file) return
    const targetProject = projectId || projects[0]?.id
    if (!targetProject) {
      notify('error', 'Select a project before uploading a thumbnail.')
      return
    }

    setUploadingThumb(true)
    try {
      const supabase = createSupabaseBrowserClient()
      const res = await uploadProjectImageToStorage(
        supabase,
        targetProject,
        file,
      )
      onDone(res.publicUrl)
      notify('success', 'Thumbnail uploaded to Supabase Storage.')
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Thumbnail upload failed.',
      )
    } finally {
      setUploadingThumb(false)
      e.target.value = ''
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!projectId) {
      notify('error', 'Please select a project for this video.')
      return
    }
    if (!detected) {
      notify(
        'error',
        urlError || 'Provide a valid Instagram, YouTube, or Vimeo URL.',
      )
      return
    }

    setBusyId('create')
    try {
      await unwrapAction(
        adminAddVideoEmbedFn({
          data: {
            project_id: projectId,
            media_role: 'gallery',
            media_url: videoUrl,
            embed_provider: detected.provider,
            title: title.trim() || null,
            description: description.trim() || null,
            category_id: categoryId || null,
            thumbnail_url: thumbnailUrl.trim() || null,
            featured,
            status,
            display_order: Number(displayOrder) || 0,
          },
        }),
      )
      notify(
        'success',
        `${detected.fallback.providerLabel} added cleanly.`,
      )
      setVideoUrl('')
      setDetected(null)
      setUrlError(null)
      setTitle('')
      setDescription('')
      setCategoryId('')
      setThumbnailUrl('')
      setFeatured(false)
      setDisplayOrder(videos.length + 1)
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to save video entry.',
      )
    } finally {
      setBusyId(null)
    }
  }

  const startEdit = (item: ProjectMediaWithProject) => {
    setEditingId(item.id)
    setEditTitle(item.title ?? '')
    setEditDescription(item.description ?? '')
    setEditUrl(item.original_url ?? item.media_url)
    setEditCategoryId(item.category_id ?? '')
    setEditThumb(item.thumbnail_url ?? '')
    setEditStatus(item.status)
    setEditFeatured(item.featured)
  }

  const saveEdit = async (item: ProjectMediaWithProject) => {
    setBusyId(item.id)
    try {
      await unwrapAction(
        adminUpdateMediaFn({
          data: {
            id: item.id,
            data: {
              title: editTitle.trim() || null,
              description: editDescription.trim() || null,
              media_url: editUrl.trim(),
              category_id: editCategoryId || null,
              thumbnail_url: editThumb.trim() || null,
              status: editStatus,
              featured: editFeatured,
            },
          },
        }),
      )
      setEditingId(null)
      notify('success', 'Video entry updated.')
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to update video entry.',
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleToggleStatus = async (item: ProjectMediaWithProject) => {
    setBusyId(item.id)
    try {
      const next: MediaPublishStatus =
        item.status === 'published' ? 'draft' : 'published'
      await unwrapAction(
        adminUpdateMediaFn({
          data: { id: item.id, data: { status: next } },
        }),
      )
      notify(
        'success',
        next === 'published' ? 'Video published.' : 'Video unpublished (draft).',
      )
      router.refresh()
    } finally {
      setBusyId(null)
    }
  }

  const handleToggleFeatured = async (item: ProjectMediaWithProject) => {
    setBusyId(item.id)
    try {
      const nextFeatured = !item.featured
      await unwrapAction(
        adminUpdateMediaFn({
          data: {
            id: item.id,
            data: {
              featured: nextFeatured,
              show_in_featured_works: nextFeatured,
            },
          },
        }),
      )
      notify(
        'success',
        nextFeatured
          ? 'Video marked as Featured for public showcases.'
          : 'Video removed from Featured.',
      )
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to toggle featured state.',
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleReorder = async (item: ProjectMediaWithProject, dir: -1 | 1) => {
    const idx = videos.findIndex((v) => v.id === item.id)
    const targetIdx = idx + dir
    if (idx < 0 || targetIdx < 0 || targetIdx >= videos.length) return
    const sibling = videos[targetIdx]
    setBusyId(item.id)
    try {
      await Promise.all([
        unwrapAction(
          adminUpdateMediaFn({
            data: { id: item.id, data: { display_order: targetIdx } },
          }),
        ),
        unwrapAction(
          adminUpdateMediaFn({
            data: { id: sibling.id, data: { display_order: idx } },
          }),
        ),
      ])
      notify('success', 'Video display order updated.')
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
        adminDeleteMediaFn({
          data: {
            id: deleteTarget.id,
            label: deleteTarget.title || deleteTarget.embed_provider || 'video',
          },
        }),
      )
      notify('success', 'Video entry removed.')
      setDeleteTarget(null)
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to delete video.',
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
            External Video Management
          </h1>
          <p className="mt-1 text-xs text-neutral-400">
            Embed Instagram Reels, Instagram Posts, YouTube Videos, YouTube
            Shorts, and Vimeo Videos without uploading video files.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#00d26a] px-4 py-2 text-xs font-semibold text-[#0a0b0d]"
        >
          <Plus className="h-4 w-4" />
          <span>{showCreate ? 'Hide Add Form' : 'Add External Video'}</span>
        </button>
      </div>

      {/* Add External Video Form */}
      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="mt-6 grid gap-6 rounded-xl border border-white/10 bg-[#12151c] p-6 lg:grid-cols-12"
        >
          <div className="space-y-4 lg:col-span-7">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Film className="h-4 w-4 text-[#00d26a]" />
              <span>Add External Video URL</span>
            </h2>

            <div>
              <label className="block text-xs text-neutral-300">
                External Video URL * (Auto-detects provider)
              </label>
              <input
                type="url"
                required
                value={videoUrl}
                onChange={(e) => handleUrlChange(e.target.value)}
                placeholder="https://www.instagram.com/reel/... | https://youtube.com/shorts/... | https://vimeo.com/..."
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
              />
              {urlError && (
                <p className="mt-1.5 text-xs text-red-400">{urlError}</p>
              )}
              {detected && (
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 font-medium text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#00d26a]" />
                    Detected: {detected.fallback.providerLabel}
                  </span>
                  <span className="font-mono text-[11px] text-neutral-400">
                    Shortcode / ID: {detected.embedId} &bull; Ratio:{' '}
                    {detected.defaultAspectRatio}
                  </span>
                </div>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs text-neutral-300">
                  Video Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Launch Campaign Reel"
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs text-neutral-300">
                  Assign to Project *
                </label>
                <select
                  required
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
                >
                  <option value="">Select project...</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs text-neutral-300">
                  Category
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
                >
                  <option value="">None</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-neutral-300">Status</label>
                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as MediaPublishStatus)
                  }
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
                >
                  <option value="published">Published</option>
                  <option value="draft">Draft</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-neutral-300">
                  Display Order
                </label>
                <input
                  type="number"
                  min={0}
                  value={displayOrder}
                  onChange={(e) => setDisplayOrder(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-neutral-300">
                Description
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Brief context or creative notes for this video..."
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
              />
            </div>

            {/* Separate Thumbnail Upload or URL */}
            <div>
              <label className="block text-xs text-neutral-300">
                Custom / Fallback Thumbnail (Upload Image or Paste URL)
              </label>
              <div className="mt-1 flex flex-wrap gap-2">
                <input
                  type="url"
                  value={thumbnailUrl}
                  onChange={(e) => setThumbnailUrl(e.target.value)}
                  placeholder="https://... (optional fallback image)"
                  className="flex-1 rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
                />
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-neutral-200 hover:bg-white/10">
                  <ImagePlus className="h-3.5 w-3.5 text-[#00d26a]" />
                  <span>
                    {uploadingThumb ? 'Uploading...' : 'Upload Thumbnail'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={!configured || uploadingThumb}
                    onChange={(e) => handleThumbnailUpload(e, setThumbnailUrl)}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <label className="flex items-center gap-2 text-xs text-neutral-300">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(e) => setFeatured(e.target.checked)}
                />
                <span>Feature this video</span>
              </label>

              <button
                type="submit"
                disabled={!configured || !detected || busyId === 'create'}
                className="rounded-lg bg-[#00d26a] px-5 py-2.5 text-xs font-semibold text-[#0a0b0d] disabled:opacity-40"
              >
                {busyId === 'create' ? 'Saving...' : 'Save External Video'}
              </button>
            </div>
          </div>

          {/* Live Preview Panel */}
          <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#0c0e12] p-4 lg:col-span-5">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-neutral-400">
                Live Embed Preview
              </p>
              {detected ? (
                <div className="mt-3">
                  <VideoEmbedPlayer
                    key={`${detected.provider}-${detected.embedId}`}
                    dark
                    autoActivate
                    media={{
                      id: 'live-preview',
                      project_id: projectId || 'preview',
                      client_id: null,
                      media_type: 'video',
                      media_role: 'gallery',
                      media_url: detected.canonicalUrl,
                      original_url: detected.originalUrl,
                      embed_url: detected.embedUrl,
                      thumbnail_url:
                        thumbnailUrl.trim() || detected.suggestedThumbnailUrl,
                      embed_provider: detected.provider,
                      title: title.trim() || null,
                      description: description.trim() || null,
                      category_id: categoryId || null,
                      show_in_portfolio: true,
                      show_in_client_showcase: true,
                      show_in_featured_works: featured,
                      featured,
                      status,
                      display_order: 0,
                      verified_views: null,
                      verified_likes: null,
                      verified_comments: null,
                      followers_gained: null,
                      metrics_measured_at: null,
                      metrics_verified_by: null,
                      storage_path: null,
                      mime_type: null,
                      file_size: null,
                      width: null,
                      height: null,
                      alt_text: null,
                      caption: title.trim() || null,
                      embed_id: detected.embedId,
                      metadata: {
                        embedUrl: detected.embedUrl,
                        defaultAspectRatio: detected.defaultAspectRatio,
                      },
                      created_at: new Date().toISOString(),
                    }}
                  />
                </div>
              ) : (
                <div className="mt-4 flex min-h-[240px] flex-col items-center justify-center rounded-xl border border-dashed border-white/10 p-6 text-center text-xs text-neutral-500">
                  <Film className="mb-2 h-6 w-6 text-neutral-600" />
                  Paste an Instagram Reel, Instagram Post, YouTube, YouTube
                  Short, or Vimeo URL to preview it here.
                </div>
              )}
            </div>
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
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search videos by title, URL, or project..."
            className="w-full rounded-lg border border-white/10 bg-[#0c0e12] py-2 pl-9 pr-3 text-xs text-white"
          />
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <select
            value={providerFilter}
            onChange={(e) =>
              setProviderFilter(e.target.value as 'all' | EmbedProvider)
            }
            className="rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
          >
            <option value="all">All Providers</option>
            <option value="instagram_reel">Instagram Reels</option>
            <option value="instagram_post">Instagram Posts</option>
            <option value="youtube">YouTube Videos</option>
            <option value="youtube_short">YouTube Shorts</option>
            <option value="vimeo">Vimeo</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | MediaPublishStatus)
            }
            className="rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
          </select>
        </div>
      </div>

      {/* Video Entries Table */}
      <div className="mt-4 overflow-hidden rounded-xl border border-white/10 bg-[#12151c]">
        {filteredVideos.length > 0 ? (
          <div className="divide-y divide-white/5">
            {filteredVideos.map((item) => {
              const globalIdx = videos.findIndex((v) => v.id === item.id)
              const isEditing = editingId === item.id
              const providerLabel = item.embed_provider
                ? getVideoProviderLabel(item.embed_provider)
                : 'External Video'

              return (
                <div key={item.id} className="p-4 text-xs">
                  <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={globalIdx === 0 || busyId === item.id}
                          onClick={() => handleReorder(item, -1)}
                          className="rounded p-1 text-neutral-400 hover:bg-white/10 disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={
                            globalIdx === videos.length - 1 ||
                            busyId === item.id
                          }
                          onClick={() => handleReorder(item, 1)}
                          className="rounded p-1 text-neutral-400 hover:bg-white/10 disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {item.thumbnail_url ? (
                        <img
                          src={item.thumbnail_url}
                          alt={item.title ?? providerLabel}
                          className="h-12 w-16 shrink-0 rounded-lg object-cover"
                        />
                      ) : (
                        <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg bg-[#0c0e12] text-[#00d26a]">
                          <Film className="h-5 w-5" />
                        </span>
                      )}

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-white">
                            {item.title || item.caption || providerLabel}
                          </span>
                          <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[10px] text-[#00d26a]">
                            {providerLabel}
                          </span>
                          {item.category && (
                            <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] text-neutral-300">
                              {item.category.name}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-neutral-500">
                          {item.project?.title ?? 'Unlinked'} &bull;{' '}
                          {item.media_url}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleToggleStatus(item)}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                          item.status === 'published'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        <Globe className="h-3 w-3" />
                        <span>{item.status}</span>
                      </button>

                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleToggleFeatured(item)}
                        className={`rounded-lg p-1.5 ${
                          item.featured
                            ? 'bg-amber-400/15 text-amber-300'
                            : 'text-neutral-500 hover:bg-white/10'
                        }`}
                        title="Toggle featured"
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${
                            item.featured ? 'fill-current' : ''
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => setPreviewVideo(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1.5 text-neutral-200 hover:bg-white/10"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Preview</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          isEditing ? setEditingId(null) : startEdit(item)
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-white hover:bg-white/15"
                      >
                        <Pencil className="h-3 w-3" />
                        <span>{isEditing ? 'Close' : 'Edit'}</span>
                      </button>

                      <a
                        href={item.media_url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-white/10 p-1.5 text-neutral-300 hover:bg-white/10"
                        title="Open external source"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="rounded-lg border border-red-500/20 p-1.5 text-red-400 hover:bg-red-500/15"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Inline Edit Form */}
                  {isEditing && (
                    <div className="mt-4 grid gap-3 rounded-xl border border-white/10 bg-[#0c0e12] p-4 sm:grid-cols-2">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        placeholder="Video title"
                        className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-2 text-xs text-white"
                      />
                      <select
                        value={editCategoryId}
                        onChange={(e) => setEditCategoryId(e.target.value)}
                        className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-2 text-xs text-white"
                      >
                        <option value="">No category</option>
                        {categories.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="url"
                        value={editUrl}
                        onChange={(e) => setEditUrl(e.target.value)}
                        placeholder="External video URL"
                        className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-2 text-xs text-white sm:col-span-2"
                      />
                      <div className="flex gap-2 sm:col-span-2">
                        <input
                          type="url"
                          value={editThumb}
                          onChange={(e) => setEditThumb(e.target.value)}
                          placeholder="Thumbnail / fallback URL"
                          className="flex-1 rounded-lg border border-white/10 bg-[#12151c] px-3 py-2 text-xs text-white"
                        />
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 px-3 py-2 text-xs text-neutral-200 hover:bg-white/5">
                          <ImagePlus className="h-3.5 w-3.5 text-[#00d26a]" />
                          <span>Upload</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) =>
                              handleThumbnailUpload(e, setEditThumb)
                            }
                            className="sr-only"
                          />
                        </label>
                      </div>
                      <textarea
                        rows={2}
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        placeholder="Video description"
                        className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-2 text-xs text-white sm:col-span-2"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
                        <div className="flex items-center gap-4">
                          <select
                            value={editStatus}
                            onChange={(e) =>
                              setEditStatus(
                                e.target.value as MediaPublishStatus,
                              )
                            }
                            className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
                          >
                            <option value="published">Published</option>
                            <option value="draft">Draft</option>
                          </select>
                          <label className="flex items-center gap-1.5 text-xs text-neutral-300">
                            <input
                              type="checkbox"
                              checked={editFeatured}
                              onChange={(e) =>
                                setEditFeatured(e.target.checked)
                              }
                            />
                            <span>Featured</span>
                          </label>
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-neutral-300"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => saveEdit(item)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#00d26a] px-4 py-1.5 text-xs font-semibold text-[#0a0b0d]"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Save Video</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        ) : (
          <div className="p-12 text-center text-xs text-neutral-400">
            {configured
              ? 'No external videos added yet. Paste a URL above to register your first Reel, Post, YouTube, or Vimeo embed.'
              : 'Connect Supabase in .env to manage external video embeds.'}
          </div>
        )}
      </div>

      {/* Preview Modal */}
      {previewVideo && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#12151c] p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                {previewVideo.title || 'External Video Preview'}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewVideo(null)}
                className="rounded-lg p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <VideoEmbedPlayer media={previewVideo} dark autoActivate />
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete external video?"
        description="This removes the external video reference from Supabase. The original video on Instagram, YouTube, or Vimeo is never touched."
        confirmLabel="Delete Video"
        busy={Boolean(deleteTarget && busyId === deleteTarget.id)}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminShell>
  )
}

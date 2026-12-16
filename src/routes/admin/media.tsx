import { createFileRoute, Link, useRouter } from '@tanstack/react-router'
import {
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Film,
  ImagePlus,
  Replace,
  Search,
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
  adminAddVideoEmbedFn,
  adminDeleteMediaFn,
  adminPreviewVideoEmbedFn,
  adminUpdateMediaFn,
  fetchAdminMediaLibraryState,
} from '@/lib/server/admin.functions'
import type { ParsedVideoEmbed } from '@/lib/media/videoEmbed'
import {
  replaceProjectImageMedia,
  uploadAndAttachProjectImage,
  type ProjectMediaWithProject,
} from '@/lib/services/media.service'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import type { EmbedProvider, MediaRole, MediaType } from '@/types/database'

export const Route = createFileRoute('/admin/media')({
  loader: () => fetchAdminMediaLibraryState(),
  head: () => ({
    meta: [{ title: 'Media Library — Betroverse Admin' }, { name: 'robots', content: 'noindex, nofollow' }],
  }),
  component: AdminMediaLibraryPage,
})

const PAGE_SIZE = 12

function AdminMediaLibraryPage() {
  const { configured, authenticated, adminEmail, adminRole, mediaItems, projects } =
    Route.useLoaderData()
  const router = useRouter()

  const [selectedProjectId, setSelectedProjectId] = useState(
    projects[0]?.id ?? '',
  )
  const [imageRole, setImageRole] = useState<MediaRole>('poster')
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [uploadStage, setUploadStage] = useState('')

  const [videoProvider, setVideoProvider] = useState<'auto' | EmbedProvider>(
    'auto',
  )
  const [videoUrl, setVideoUrl] = useState('')
  const [videoPoster, setVideoPoster] = useState('')
  const [videoCaption, setVideoCaption] = useState('')
  const [videoPreview, setVideoPreview] = useState<ParsedVideoEmbed | null>(
    null,
  )

  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | MediaType>('all')
  const [roleFilter, setRoleFilter] = useState<'all' | MediaRole>('all')
  const [page, setPage] = useState(1)

  const [busyId, setBusyId] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] =
    useState<ProjectMediaWithProject | null>(null)
  const [toast, setToast] = useState<ToastMessage | null>(null)

  const notify = (type: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), type, text })
  }

  const filteredMedia = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return mediaItems.filter((m) => {
      if (typeFilter !== 'all' && m.media_type !== typeFilter) return false
      if (roleFilter !== 'all' && m.media_role !== roleFilter) return false
      if (q) {
        const hay = [
          m.caption,
          m.alt_text,
          m.media_url,
          m.embed_provider,
          m.project?.title,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [mediaItems, searchQuery, typeFilter, roleFilter])

  const totalPages = Math.max(1, Math.ceil(filteredMedia.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const paginatedMedia = filteredMedia.slice(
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

  const handleUploadImages = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return
    if (!selectedProjectId) {
      notify('error', 'Select a target project before uploading images.')
      return
    }

    setUploadProgress(5)
    setUploadStage('Starting upload...')
    try {
      const supabase = createSupabaseBrowserClient()
      for (let i = 0; i < files.length; i += 1) {
        await uploadAndAttachProjectImage(supabase, {
          projectId: selectedProjectId,
          file: files[i],
          mediaRole: imageRole,
          onProgress: (percent, stage) => {
            setUploadProgress(percent)
            setUploadStage(`${files[i].name}: ${stage}`)
          },
        })
      }
      notify('success', `${files.length} image(s) uploaded and attached.`)
      await router.invalidate()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Image upload failed.',
      )
    } finally {
      setTimeout(() => {
        setUploadProgress(null)
        setUploadStage('')
      }, 600)
      e.target.value = ''
    }
  }

  const handleReplaceImage = async (
    mediaId: string,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0]
    if (!file) return

    setBusyId(mediaId)
    setUploadProgress(15)
    setUploadStage('Replacing image...')
    try {
      const supabase = createSupabaseBrowserClient()
      await replaceProjectImageMedia(supabase, {
        mediaId,
        file,
        onProgress: (p, s) => {
          setUploadProgress(p)
          setUploadStage(s)
        },
      })
      notify('success', 'Image replaced successfully.')
      await router.invalidate()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to replace image.',
      )
    } finally {
      setBusyId(null)
      setTimeout(() => {
        setUploadProgress(null)
        setUploadStage('')
      }, 600)
      e.target.value = ''
    }
  }

  const handleValidateVideo = async () => {
    try {
      const parsed = await adminPreviewVideoEmbedFn({
        data: {
          url: videoUrl,
          thumbnailUrl: videoPoster.trim() ? videoPoster.trim() : null,
        },
      })
      setVideoPreview(parsed)
      notify(
        'success',
        `Valid ${parsed.fallback.providerLabel} URL (${parsed.embedId}).`,
      )
    } catch (err) {
      setVideoPreview(null)
      notify('error', err instanceof Error ? err.message : 'Invalid video URL.')
    }
  }

  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedProjectId) {
      notify('error', 'Select a target project before attaching a video.')
      return
    }
    try {
      await adminAddVideoEmbedFn({
        data: {
          project_id: selectedProjectId,
          media_role: 'gallery',
          media_url: videoUrl,
          embed_provider:
            videoProvider === 'auto' ? undefined : videoProvider,
          thumbnail_url: videoPoster.trim() ? videoPoster.trim() : null,
          caption: videoCaption.trim() ? videoCaption.trim() : null,
        },
      })
      setVideoUrl('')
      setVideoPoster('')
      setVideoCaption('')
      setVideoPreview(null)
      notify('success', 'External video embed saved.')
      await router.invalidate()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to attach video.',
      )
    }
  }

  const handleChangeRole = async (id: string, role: MediaRole) => {
    setBusyId(id)
    try {
      await adminUpdateMediaFn({ data: { id, data: { media_role: role } } })
      notify('success', 'Media role updated.')
      await router.invalidate()
    } finally {
      setBusyId(null)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setBusyId(deleteTarget.id)
    try {
      await adminDeleteMediaFn({
        data: {
          id: deleteTarget.id,
          label: deleteTarget.caption || deleteTarget.media_type,
        },
      })
      notify('success', 'Media deleted.')
      setDeleteTarget(null)
      await router.invalidate()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to delete media.',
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
        <h1 className="text-xl font-semibold text-white">Media Management</h1>
        <p className="mt-1 text-xs text-neutral-400">
          Upload images to Supabase Storage and manage external Instagram,
          YouTube, and Vimeo embeds across projects.
        </p>
      </div>

      {/* Upload & External Video Workbench */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-white/10 bg-[#12151c] p-6">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <ImagePlus className="h-4 w-4 text-[#00d26a]" />
            <span>Upload Images to Storage</span>
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] text-neutral-400">
                Target Project *
              </label>
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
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
            <div>
              <label className="block text-[11px] text-neutral-400">
                Asset Type
              </label>
              <select
                value={imageRole}
                onChange={(e) => setImageRole(e.target.value as MediaRole)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
              >
                <option value="poster">Poster Design</option>
                <option value="branding">Branding Image</option>
                <option value="gallery">Project Gallery</option>
                <option value="thumbnail">Thumbnail</option>
              </select>
            </div>
          </div>

          {uploadProgress !== null && (
            <div className="mt-4">
              <div className="flex justify-between text-[11px] text-emerald-300">
                <span>{uploadStage}</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  style={{ width: `${uploadProgress}%` }}
                  className="h-full bg-[#00d26a] transition-all"
                />
              </div>
            </div>
          )}

          <label className="mt-4 flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#0c0e12] px-4 py-6 text-xs text-neutral-300 hover:border-[#00d26a]">
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={!configured || !selectedProjectId || uploadProgress !== null}
              onChange={handleUploadImages}
              className="sr-only"
            />
            <span>
              {projects.length === 0
                ? 'Create a project first to attach images'
                : 'Select image files to upload'}
            </span>
          </label>
        </div>

        <form
          onSubmit={handleAddVideo}
          className="space-y-3 rounded-xl border border-white/10 bg-[#12151c] p-6"
        >
          <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
            <Film className="h-4 w-4 text-[#00d26a]" />
            <span>Add External Video URL</span>
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <select
              value={selectedProjectId}
              onChange={(e) => setSelectedProjectId(e.target.value)}
              className="rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
            >
              <option value="">Target project...</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <select
              value={videoProvider}
              onChange={(e) =>
                setVideoProvider(e.target.value as 'auto' | EmbedProvider)
              }
              className="rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
            >
              <option value="auto">Auto-Detect Provider</option>
              <option value="instagram_reel">Instagram Reel</option>
              <option value="instagram_post">Instagram Post</option>
              <option value="youtube">YouTube</option>
              <option value="vimeo">Vimeo</option>
            </select>
          </div>
          <div className="flex gap-2">
            <input
              type="url"
              required
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="https://www.instagram.com/reel/..."
              className="flex-1 rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
            />
            <button
              type="button"
              onClick={handleValidateVideo}
              className="rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-neutral-200 hover:bg-white/5"
            >
              Validate
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="url"
              value={videoPoster}
              onChange={(e) => setVideoPoster(e.target.value)}
              placeholder="Fallback thumbnail URL (optional)"
              className="rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
            />
            <input
              type="text"
              value={videoCaption}
              onChange={(e) => setVideoCaption(e.target.value)}
              placeholder="Caption (optional)"
              className="rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
            />
          </div>
          {videoPreview && (
            <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
              Detected {videoPreview.fallback.providerLabel} (
              {videoPreview.embedId})
            </p>
          )}
          <button
            type="submit"
            disabled={!configured || !selectedProjectId}
            className="rounded-lg bg-[#00d26a] px-4 py-2 text-xs font-semibold text-[#0a0b0d] disabled:opacity-40"
          >
            Attach External Video
          </button>
        </form>
      </div>

      {/* Filters */}
      <div className="mt-6 flex flex-col gap-3 rounded-xl border border-white/10 bg-[#12151c] p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setPage(1)
            }}
            placeholder="Search media, captions, projects..."
            className="w-full rounded-lg border border-white/10 bg-[#0c0e12] py-2 pl-9 pr-3 text-xs text-white"
          />
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <select
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value as 'all' | MediaType)
              setPage(1)
            }}
            className="rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
          >
            <option value="all">All Types</option>
            <option value="image">Images</option>
            <option value="video">External Videos</option>
          </select>
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value as 'all' | MediaRole)
              setPage(1)
            }}
            className="rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
          >
            <option value="all">All Roles</option>
            <option value="poster">Poster</option>
            <option value="branding">Branding</option>
            <option value="gallery">Gallery</option>
            <option value="thumbnail">Thumbnail</option>
          </select>
        </div>
      </div>

      {/* Media Grid */}
      {paginatedMedia.length > 0 ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {paginatedMedia.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between overflow-hidden rounded-xl border border-white/10 bg-[#12151c]"
            >
              <div className="relative aspect-[16/10] bg-[#0c0e12]">
                {item.thumbnail_url || item.media_type === 'image' ? (
                  <img
                    src={item.thumbnail_url ?? item.media_url}
                    alt={item.alt_text ?? 'Media'}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-2 p-4 text-center text-xs text-neutral-400">
                    <Film className="h-6 w-6 text-[#00d26a]" />
                    <span>{item.embed_provider}</span>
                  </div>
                )}
                <span className="absolute left-2.5 top-2.5 rounded-full bg-black/75 px-2.5 py-0.5 font-mono text-[10px] uppercase text-[#00d26a]">
                  {item.media_type === 'video'
                    ? item.embed_provider
                    : item.media_role}
                </span>
              </div>

              <div className="space-y-3 p-4 text-xs">
                <div>
                  <p className="truncate font-medium text-white">
                    {item.project?.title ?? 'Unlinked Project'}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-neutral-500">
                    {item.caption || item.media_url}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                  <select
                    value={item.media_role}
                    disabled={busyId === item.id}
                    onChange={(e) =>
                      handleChangeRole(item.id, e.target.value as MediaRole)
                    }
                    className="rounded border border-white/10 bg-[#0c0e12] px-2 py-1 text-[11px] text-neutral-200"
                  >
                    <option value="poster">Poster</option>
                    <option value="branding">Branding</option>
                    <option value="gallery">Gallery</option>
                    <option value="thumbnail">Thumbnail</option>
                  </select>

                  <div className="flex items-center gap-1.5">
                    {item.media_type === 'image' && (
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/10 px-2 py-1 text-[11px] text-neutral-200 hover:bg-white/10">
                        <Replace className="h-3 w-3" />
                        <span>Replace</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleReplaceImage(item.id, e)}
                          className="sr-only"
                        />
                      </label>
                    )}
                    {item.project && (
                      <Link
                        to="/admin/projects/$id"
                        params={{ id: item.project.id }}
                        className="rounded border border-white/10 p-1.5 text-neutral-300 hover:bg-white/10"
                        title="Open in Project Editor"
                      >
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="rounded p-1.5 text-red-400 hover:bg-red-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-6 rounded-xl border border-dashed border-white/10 bg-[#12151c] p-12 text-center text-xs text-neutral-400">
          No media assets found matching your filter.
        </div>
      )}

      {filteredMedia.length > PAGE_SIZE && (
        <div className="mt-5 flex items-center justify-between text-xs text-neutral-400">
          <span>
            Page {currentPage} of {totalPages} ({filteredMedia.length} assets)
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-lg border border-white/10 p-2 disabled:opacity-30"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-lg border border-white/10 p-2 disabled:opacity-30"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete media asset?"
        description="This permanently removes the media entry from its project and deletes any uploaded Storage image."
        confirmLabel="Delete"
        busy={Boolean(deleteTarget && busyId === deleteTarget.id)}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminShell>
  )
}

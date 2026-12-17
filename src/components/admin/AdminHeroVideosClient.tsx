'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowDown,
  ArrowUp,
  Check,
  Clapperboard,
  Eye,
  Film,
  Globe,
  ImagePlus,
  Pencil,
  Play,
  Plus,
  Power,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import { useState } from 'react'
import {
  AdminAuthRequiredCard,
  AdminToast,
  ConfirmDialog,
  type ToastMessage,
} from '@/components/admin/AdminFeedback'
import { AdminShell } from '@/components/admin/AdminShell'
import {
  computeFileSha256,
  deleteHeroStoragePaths,
  extractVideoPosterBlob,
  formatFileSize,
  uploadHeroThumbnailToStorage,
  uploadHeroVideoFileToStorage,
  validateHeroThumbnailFile,
  validateHeroVideoFile,
} from '@/lib/media/heroVideoStorage'
import { unwrapAction } from '@/lib/server/actionClient'
import {
  adminCreateHeroVideoFn,
  adminDeleteHeroVideoFn,
  adminReorderHeroVideosFn,
  adminUpdateHeroVideoFn,
  adminUpdateHeroVideoSettingsFn,
  type AdminHeroVideosState,
} from '@/lib/server/admin.functions'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import type { HeroVideo } from '@/types/database'

export function AdminHeroVideosClient({
  initialData,
}: {
  initialData: AdminHeroVideosState
}) {
  const {
    configured,
    authenticated,
    adminEmail,
    adminRole,
    migrationPending = false,
    schemaError = null,
    videos,
    maxActiveVideos: initialMaxActive,
    maxSizeMb: initialMaxSizeMb,
  } = initialData
  const router = useRouter()

  // Hero configuration limits
  const [maxActiveInput, setMaxActiveInput] = useState(initialMaxActive)
  const [maxSizeMbInput, setMaxSizeMbInput] = useState(initialMaxSizeMb)
  const [savingConfig, setSavingConfig] = useState(false)

  // Upload form state
  const [title, setTitle] = useState('')
  const [selectedVideoFile, setSelectedVideoFile] = useState<File | null>(null)
  const [selectedThumbFile, setSelectedThumbFile] = useState<File | null>(null)
  const [selectedExistingThumbUrl, setSelectedExistingThumbUrl] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [displayOrder, setDisplayOrder] = useState(videos.length)

  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [uploadStage, setUploadStage] = useState('')

  // Edit / Preview / Delete state
  const [editingVideo, setEditingVideo] = useState<HeroVideo | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editActive, setEditActive] = useState(true)
  const [editOrder, setEditOrder] = useState(0)
  const [editThumbUrl, setEditThumbUrl] = useState('')
  const [editThumbPath, setEditThumbPath] = useState<string | null>(null)
  const [uploadingEditThumb, setUploadingEditThumb] = useState(false)

  const [previewVideo, setPreviewVideo] = useState<HeroVideo | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<HeroVideo | null>(null)
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({})
  const [busyId, setBusyId] = useState<string | null>(null)
  const [toast, setToast] = useState<ToastMessage | null>(null)

  const notify = (type: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), type, text })
  }

  if (configured && !authenticated) {
    return (
      <AdminShell adminEmail={null} configured={configured}>
        <AdminAuthRequiredCard />
      </AdminShell>
    )
  }

  const activeVideosCount = videos.filter((v) => v.is_active).length
  const existingThumbs = videos
    .filter((v) => Boolean(v.thumbnail_url))
    .map((v) => ({ id: v.id, title: v.title, url: v.thumbnail_url! }))

  const handleSaveLimits = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingConfig(true)
    try {
      const res = await unwrapAction(
        adminUpdateHeroVideoSettingsFn({
          data: {
            hero_max_active_videos: Number(maxActiveInput),
            hero_video_max_size_mb: Number(maxSizeMbInput),
          },
        }),
      )
      setMaxActiveInput(res.maxActiveVideos)
      setMaxSizeMbInput(res.maxSizeMb)
      notify(
        'success',
        `Saved limits: max ${res.maxActiveVideos} active videos, ${res.maxSizeMb} MB per MP4.`,
      )
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to save Hero video limits.',
      )
    } finally {
      setSavingConfig(false)
    }
  }

  const handleSelectVideoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      validateHeroVideoFile(file, maxSizeMbInput)
      setSelectedVideoFile(file)
      if (!title.trim()) {
        const cleanName = file.name
          .replace(/\.[^.]+$/, '')
          .replace(/[-_]+/g, ' ')
          .trim()
        setTitle(cleanName)
      }
    } catch (err) {
      setSelectedVideoFile(null)
      notify(
        'error',
        err instanceof Error ? err.message : 'Invalid MP4 video file.',
      )
    } finally {
      e.target.value = ''
    }
  }

  const handleSelectThumbFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      validateHeroThumbnailFile(file)
      setSelectedThumbFile(file)
      setSelectedExistingThumbUrl('')
    } catch (err) {
      setSelectedThumbFile(null)
      notify(
        'error',
        err instanceof Error ? err.message : 'Invalid thumbnail image.',
      )
    } finally {
      e.target.value = ''
    }
  }

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedVideoFile) {
      notify('error', 'Select an MP4 video file to upload.')
      return
    }
    if (!title.trim() || title.trim().length < 2) {
      notify('error', 'Enter a video title (at least 2 characters).')
      return
    }
    if (isActive && activeVideosCount >= maxActiveInput) {
      notify(
        'error',
        `Maximum active Hero videos limit (${maxActiveInput}) reached. Uncheck "Active on Homepage" or increase the limit first.`,
      )
      return
    }

    setUploading(true)
    setUploadProgress(5)
    setUploadStage('Validating MP4 & checking duplicates...')

    const uploadedStoragePaths: string[] = []
    const supabase = createSupabaseBrowserClient()

    try {
      validateHeroVideoFile(selectedVideoFile, maxSizeMbInput)
      const fileHash = await computeFileSha256(selectedVideoFile)
      if (videos.some((v) => v.file_hash && v.file_hash === fileHash)) {
        throw new Error(
          'This exact video file has already been uploaded. Duplicate uploads are blocked.',
        )
      }

      const uploadedVideo = await uploadHeroVideoFileToStorage(
        supabase,
        selectedVideoFile,
        {
          maxSizeMb: maxSizeMbInput,
          fileHash,
          onProgress: (pct, stage) => {
            setUploadProgress(pct)
            setUploadStage(stage)
          },
        },
      )
      uploadedStoragePaths.push(uploadedVideo.storagePath)

      let thumbStoragePath: string | null = null
      let thumbUrl: string | null = selectedExistingThumbUrl.trim() || null

      if (selectedThumbFile) {
        setUploadProgress(88)
        setUploadStage('Uploading custom thumbnail...')
        const uploadedThumb = await uploadHeroThumbnailToStorage(
          supabase,
          selectedThumbFile,
        )
        thumbStoragePath = uploadedThumb.storagePath
        thumbUrl = uploadedThumb.publicUrl
        uploadedStoragePaths.push(uploadedThumb.storagePath)
      } else if (!thumbUrl) {
        setUploadProgress(88)
        setUploadStage('Generating video poster thumbnail...')
        const frameBlob = await extractVideoPosterBlob(selectedVideoFile)
        if (frameBlob) {
          const autoThumbFile = new File([frameBlob], 'poster.jpg', {
            type: 'image/jpeg',
          })
          const uploadedThumb = await uploadHeroThumbnailToStorage(
            supabase,
            autoThumbFile,
          )
          thumbStoragePath = uploadedThumb.storagePath
          thumbUrl = uploadedThumb.publicUrl
          uploadedStoragePaths.push(uploadedThumb.storagePath)
        }
      }

      setUploadProgress(95)
      setUploadStage('Saving Hero video record to Supabase...')

      await unwrapAction(
        adminCreateHeroVideoFn({
          data: {
            title: title.trim(),
            video_storage_path: uploadedVideo.storagePath,
            video_url: uploadedVideo.publicUrl,
            thumbnail_storage_path: thumbStoragePath,
            thumbnail_url: thumbUrl,
            file_size_bytes: uploadedVideo.fileSize,
            file_hash: uploadedVideo.fileHash,
            mime_type: 'video/mp4',
            display_order: Number(displayOrder) || 0,
            is_active: isActive,
          },
        }),
      )

      setUploadProgress(100)
      setUploadStage('Complete')
      setTitle('')
      setSelectedVideoFile(null)
      setSelectedThumbFile(null)
      setSelectedExistingThumbUrl('')
      setDisplayOrder(videos.length + 1)
      notify('success', 'Hero video uploaded and saved.')
      router.refresh()
    } catch (err) {
      // Clean up orphan storage files if DB write failed
      if (uploadedStoragePaths.length > 0) {
        await deleteHeroStoragePaths(supabase, uploadedStoragePaths).catch(
          () => undefined,
        )
      }
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to upload Hero video.',
      )
    } finally {
      setUploading(false)
      setTimeout(() => {
        setUploadProgress(null)
        setUploadStage('')
      }, 900)
    }
  }

  const handleToggleActive = async (video: HeroVideo) => {
    if (!video.is_active && activeVideosCount >= maxActiveInput) {
      notify(
        'error',
        `Active Hero limit (${maxActiveInput}) reached. Disable another active video or raise the limit.`,
      )
      return
    }
    setBusyId(video.id)
    try {
      await unwrapAction(
        adminUpdateHeroVideoFn({
          data: { id: video.id, data: { is_active: !video.is_active } },
        }),
      )
      notify(
        'success',
        video.is_active
          ? `"${video.title}" disabled on homepage.`
          : `"${video.title}" activated on homepage.`,
      )
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to update status.',
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleReorder = async (index: number, dir: -1 | 1) => {
    const targetIdx = index + dir
    if (targetIdx < 0 || targetIdx >= videos.length) return
    const nextOrder = [...videos]
    const [moved] = nextOrder.splice(index, 1)
    nextOrder.splice(targetIdx, 0, moved)

    setBusyId(moved.id)
    try {
      await unwrapAction(
        adminReorderHeroVideosFn({
          data: { orderedIds: nextOrder.map((v) => v.id) },
        }),
      )
      notify('success', 'Hero video order updated.')
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to reorder videos.',
      )
    } finally {
      setBusyId(null)
    }
  }

  const startEdit = (video: HeroVideo) => {
    setEditingVideo(video)
    setEditTitle(video.title)
    setEditActive(video.is_active)
    setEditOrder(video.display_order)
    setEditThumbUrl(video.thumbnail_url ?? '')
    setEditThumbPath(video.thumbnail_storage_path)
  }

  const handleUploadEditThumb = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploadingEditThumb(true)
    try {
      const supabase = createSupabaseBrowserClient()
      const uploaded = await uploadHeroThumbnailToStorage(supabase, file)
      setEditThumbUrl(uploaded.publicUrl)
      setEditThumbPath(uploaded.storagePath)
      notify('success', 'New thumbnail uploaded. Click Save Changes to apply.')
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Thumbnail upload failed.',
      )
    } finally {
      setUploadingEditThumb(false)
      e.target.value = ''
    }
  }

  const handleSaveEdit = async () => {
    if (!editingVideo) return
    if (!editTitle.trim() || editTitle.trim().length < 2) {
      notify('error', 'Title must be at least 2 characters.')
      return
    }
    setBusyId(editingVideo.id)
    try {
      await unwrapAction(
        adminUpdateHeroVideoFn({
          data: {
            id: editingVideo.id,
            data: {
              title: editTitle.trim(),
              thumbnail_url: editThumbUrl.trim() || null,
              thumbnail_storage_path: editThumbPath,
              display_order: Number(editOrder) || 0,
              is_active: editActive,
            },
          },
        }),
      )
      setEditingVideo(null)
      notify('success', 'Hero video updated.')
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to save changes.',
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return
    setBusyId(deleteTarget.id)
    try {
      await unwrapAction(
        adminDeleteHeroVideoFn({
          data: { id: deleteTarget.id, label: deleteTarget.title },
        }),
      )
      setDeleteTarget(null)
      notify('success', 'Hero video and stored files permanently deleted.')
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
          <h1 className="flex items-center gap-2 text-xl font-semibold text-white">
            <Clapperboard className="h-5 w-5 text-[#00d26a]" />
            <span>Hero Video Manager</span>
          </h1>
          <p className="mt-1 text-xs text-neutral-400">
            Upload compressed MP4 (H.264) vertical showcase videos directly to
            Supabase Storage for the homepage Hero Showcase.
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-medium text-neutral-200 hover:bg-white/10"
        >
          <Globe className="h-3.5 w-3.5 text-[#00d26a]" />
          <span>View Public Homepage</span>
        </Link>
      </div>

      {(migrationPending || schemaError) && (
        <div
          role="alert"
          className="mt-5 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-5 text-xs text-amber-100"
        >
          <p className="font-semibold text-amber-300">
            {migrationPending
              ? 'Supabase Migration Required (0009_hero_videos_and_storage.sql)'
              : 'Database Error Loading Hero Videos'}
          </p>
          <p className="mt-1.5 text-amber-100/90">
            {migrationPending ? (
              <>
                Run{' '}
                <code>supabase/migrations/0009_hero_videos_and_storage.sql</code>{' '}
                (or updated <code>supabase/full_setup.sql</code>) in your
                Supabase SQL Editor to create the <code>hero_videos</code> table
                and <code>hero-videos</code> storage bucket, then click Re-check
                Database.
              </>
            ) : (
              'Could not load Hero videos cleanly from Supabase.'
            )}
          </p>
          {schemaError && (
            <p className="mt-2 rounded-lg bg-black/40 px-3 py-2 font-mono text-[11px] text-amber-200">
              {schemaError}
            </p>
          )}
          <div className="mt-3">
            <button
              type="button"
              onClick={() => router.refresh()}
              className="rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-semibold text-black hover:bg-amber-300"
            >
              Re-check Database
            </button>
          </div>
        </div>
      )}

      {/* Configurable Limits & Active Status Bar */}
      <form
        onSubmit={handleSaveLimits}
        className="mt-6 grid gap-4 rounded-2xl border border-white/10 bg-[#12151c] p-5 sm:grid-cols-12 sm:items-end"
      >
        <div className="sm:col-span-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
            Active on Homepage
          </p>
          <p className="mt-1 text-lg font-semibold text-white">
            {activeVideosCount}{' '}
            <span className="text-xs font-normal text-neutral-400">
              / {maxActiveInput} max active
            </span>
          </p>
        </div>

        <div className="sm:col-span-3">
          <label className="block text-[11px] font-medium text-neutral-400">
            Max Active Hero Videos (1–12)
          </label>
          <input
            type="number"
            min={1}
            max={12}
            value={maxActiveInput}
            onChange={(e) => setMaxActiveInput(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
          />
        </div>

        <div className="sm:col-span-3">
          <label className="block text-[11px] font-medium text-neutral-400">
            Max MP4 File Size (5–50 MB)
          </label>
          <input
            type="number"
            min={5}
            max={50}
            value={maxSizeMbInput}
            onChange={(e) => setMaxSizeMbInput(Number(e.target.value))}
            className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
          />
        </div>

        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={savingConfig || migrationPending}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-[#00d26a] hover:text-[#0a0b0d] disabled:opacity-40"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{savingConfig ? 'Saving...' : 'Save Limits'}</span>
          </button>
        </div>
      </form>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Upload New Hero Video Form */}
        <form
          onSubmit={handleUploadSubmit}
          className="space-y-4 rounded-2xl border border-white/10 bg-[#12151c] p-5 lg:col-span-5"
        >
          <div className="border-b border-white/10 pb-3">
            <h2 className="text-sm font-semibold text-white">
              Upload New Hero Video
            </h2>
            <p className="mt-1 text-[11px] text-neutral-400">
              Recommended: vertical 9:16 MP4 (H.264), compressed under{' '}
              {maxSizeMbInput} MB for crisp mobile &amp; desktop playback.
            </p>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-neutral-300">
              Video Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Brand Launch Motion Reel"
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-neutral-300">
              MP4 Video File * (Max {maxSizeMbInput} MB)
            </label>
            <label className="mt-1 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#0c0e12] px-4 py-5 text-center transition-colors hover:border-[#00d26a]">
              <Upload className="h-5 w-5 text-[#00d26a]" />
              <span className="mt-2 text-xs font-medium text-white">
                {selectedVideoFile
                  ? selectedVideoFile.name
                  : 'Choose compressed .mp4 video file'}
              </span>
              <span className="mt-1 text-[11px] text-neutral-400">
                {selectedVideoFile
                  ? `${formatFileSize(selectedVideoFile.size)} • Ready to upload`
                  : 'H.264 MP4 only • No external video links needed'}
              </span>
              <input
                type="file"
                accept="video/mp4,.mp4"
                disabled={uploading}
                onChange={handleSelectVideoFile}
                className="sr-only"
              />
            </label>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-neutral-300">
              Thumbnail Image (Optional — auto-captured from MP4 if blank)
            </label>
            <div className="mt-1 flex gap-2">
              <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-neutral-200 hover:border-[#00d26a]">
                <ImagePlus className="h-3.5 w-3.5 text-[#00d26a]" />
                <span className="truncate">
                  {selectedThumbFile
                    ? selectedThumbFile.name
                    : 'Upload Custom Thumbnail'}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  disabled={uploading}
                  onChange={handleSelectThumbFile}
                  className="sr-only"
                />
              </label>
              {selectedThumbFile && (
                <button
                  type="button"
                  onClick={() => setSelectedThumbFile(null)}
                  className="rounded-lg border border-white/10 px-2.5 text-xs text-neutral-400 hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>

            {existingThumbs.length > 0 && !selectedThumbFile && (
              <select
                value={selectedExistingThumbUrl}
                onChange={(e) => setSelectedExistingThumbUrl(e.target.value)}
                className="mt-2 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-neutral-200"
              >
                <option value="">
                  Auto-capture frame from MP4 (or pick existing thumbnail)
                </option>
                {existingThumbs.map((t) => (
                  <option key={t.id} value={t.url}>
                    Reuse thumbnail: {t.title}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-neutral-300">
                Display Order
              </label>
              <input
                type="number"
                min={0}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
              />
            </div>
            <label className="mt-5 flex items-center gap-2 text-xs text-neutral-200">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="accent-[#00d26a]"
              />
              <span>Active on Homepage</span>
            </label>
          </div>

          {uploadProgress !== null && (
            <div className="space-y-1.5 rounded-xl border border-white/10 bg-[#0c0e12] p-3 text-xs">
              <div className="flex justify-between text-neutral-200">
                <span className="truncate">{uploadStage}</span>
                <span className="font-mono text-[#b8ff3b]">
                  {uploadProgress}%
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-[#00d26a] transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={uploading || migrationPending || !selectedVideoFile}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#00d26a] px-4 py-2.5 text-xs font-semibold text-[#0a0b0d] hover:bg-[#00e676] disabled:opacity-45"
          >
            <Plus className="h-4 w-4" />
            <span>{uploading ? 'Uploading Video...' : 'Upload Hero Video'}</span>
          </button>
        </form>

        {/* Uploaded Hero Videos List */}
        <section className="rounded-2xl border border-white/10 bg-[#12151c] p-5 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h2 className="text-sm font-semibold text-white">
              Uploaded Hero Videos ({videos.length})
            </h2>
            <span className="font-mono text-[11px] text-neutral-400">
              Showing {Math.min(activeVideosCount, maxActiveInput)} active
              publicly
            </span>
          </div>

          {videos.length > 0 ? (
            <div className="mt-4 space-y-3">
              {videos.map((video, idx) => {
                const isEditing = editingVideo?.id === video.id
                return (
                  <div
                    key={video.id}
                    className="rounded-xl border border-white/10 bg-[#0c0e12] p-3.5"
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                      <div className="flex min-w-0 items-center gap-3">
                        <button
                          type="button"
                          onClick={() => setPreviewVideo(video)}
                          className="group relative h-16 w-11 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-[#12151c]"
                          title="Preview video"
                        >
                          {video.thumbnail_url && !brokenThumbs[video.id] ? (
                            <img
                              src={video.thumbnail_url}
                              alt={video.title}
                              onError={() =>
                                setBrokenThumbs((prev) => ({
                                  ...prev,
                                  [video.id]: true,
                                }))
                              }
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center text-neutral-500">
                              <Film className="h-4 w-4" />
                            </div>
                          )}
                          <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100">
                            <Play className="h-3.5 w-3.5 fill-current" />
                          </span>
                        </button>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-xs font-semibold text-white">
                              {video.title}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[9px] font-medium uppercase ${
                                video.is_active
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : 'bg-neutral-500/20 text-neutral-400'
                              }`}
                            >
                              {video.is_active ? 'Active' : 'Disabled'}
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-neutral-400">
                            {formatFileSize(video.file_size_bytes)} &bull; Order{' '}
                            #{video.display_order + 1} &bull; Stored in Supabase
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={idx === 0 || busyId === video.id}
                          onClick={() => handleReorder(idx, -1)}
                          className="rounded border border-white/10 p-1.5 text-neutral-300 hover:bg-white/10 disabled:opacity-30"
                          title="Move up"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={
                            idx === videos.length - 1 || busyId === video.id
                          }
                          onClick={() => handleReorder(idx, 1)}
                          className="rounded border border-white/10 p-1.5 text-neutral-300 hover:bg-white/10 disabled:opacity-30"
                          title="Move down"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewVideo(video)}
                          className="rounded border border-white/10 p-1.5 text-neutral-300 hover:bg-white/10"
                          title="Preview video"
                        >
                          <Eye className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === video.id}
                          onClick={() => handleToggleActive(video)}
                          className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-medium ${
                            video.is_active
                              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                              : 'border-white/10 text-neutral-300 hover:bg-white/10'
                          }`}
                        >
                          <Power className="h-2.5 w-2.5" />
                          <span>{video.is_active ? 'Disable' : 'Enable'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => startEdit(video)}
                          className="rounded border border-white/10 p-1.5 text-neutral-300 hover:bg-white/10"
                          title="Edit details"
                        >
                          <Pencil className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(video)}
                          className="rounded border border-red-500/25 p-1.5 text-red-400 hover:bg-red-500/15"
                          title="Delete video"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    {isEditing && (
                      <div className="mt-4 space-y-3 border-t border-white/10 pt-3">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            placeholder="Video title"
                            className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
                          />
                          <input
                            type="number"
                            min={0}
                            value={editOrder}
                            onChange={(e) =>
                              setEditOrder(Number(e.target.value))
                            }
                            placeholder="Display order"
                            className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
                          />
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="url"
                            value={editThumbUrl}
                            onChange={(e) => setEditThumbUrl(e.target.value)}
                            placeholder="Thumbnail URL"
                            className="flex-1 rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
                          />
                          <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-neutral-200 hover:bg-white/10">
                            <ImagePlus className="h-3.5 w-3.5 text-[#00d26a]" />
                            <span>
                              {uploadingEditThumb ? '...' : 'Replace Thumb'}
                            </span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/avif"
                              disabled={uploadingEditThumb}
                              onChange={handleUploadEditThumb}
                              className="sr-only"
                            />
                          </label>
                          <label className="inline-flex items-center gap-1.5 text-xs text-neutral-200">
                            <input
                              type="checkbox"
                              checked={editActive}
                              onChange={(e) => setEditActive(e.target.checked)}
                              className="accent-[#00d26a]"
                            />
                            <span>Active</span>
                          </label>
                        </div>

                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingVideo(null)}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-neutral-300"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Cancel</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === editingVideo.id}
                            onClick={handleSaveEdit}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#00d26a] px-3 py-1.5 text-xs font-semibold text-[#0a0b0d]"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Save Changes</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="mt-6 rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-neutral-400">
              No Hero showcase videos uploaded yet. Upload your first MP4 video
              on the left to activate the interactive homepage Hero Showcase.
            </div>
          )}
        </section>
      </div>

      {/* Inline Preview Modal */}
      {previewVideo && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewVideo(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#12151c] p-4"
          >
            <div className="mb-3 flex items-center justify-between">
              <p className="truncate text-xs font-semibold text-white">
                {previewVideo.title}
              </p>
              <button
                type="button"
                onClick={() => setPreviewVideo(null)}
                className="rounded p-1 text-neutral-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="aspect-[9/16] overflow-hidden rounded-xl bg-black">
              <video
                src={previewVideo.video_url}
                poster={previewVideo.thumbnail_url ?? undefined}
                controls
                autoPlay
                loop
                playsInline
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Hero Video"
        description={`Delete "${deleteTarget?.title ?? 'this video'}"? This permanently removes both the MP4 file and its thumbnail from Supabase Storage.`}
        confirmLabel="Delete Video"
        busy={Boolean(deleteTarget && busyId === deleteTarget.id)}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminShell>
  )
}

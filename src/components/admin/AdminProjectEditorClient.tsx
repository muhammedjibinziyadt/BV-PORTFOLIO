'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Eye,
  Film,
  Globe,
  ImagePlus,
  RefreshCw,
  Replace,
  Save,
  Trash2,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  AdminAuthRequiredCard,
  AdminToast,
  ConfirmDialog,
  type ToastMessage,
} from '@/components/admin/AdminFeedback'
import { AdminShell } from '@/components/admin/AdminShell'
import { VideoEmbedPlayer } from '@/components/portfolio/VideoEmbedPlayer'
import { unwrapAction } from '@/lib/server/actionClient'
import {
  adminAddVideoEmbedFn,
  adminDeleteMediaFn,
  adminPreviewVideoEmbedFn,
  adminReorderMediaFn,
  adminUpdateMediaFn,
  adminUpdateProjectFn,
} from '@/lib/server/admin.functions'
import type { ParsedVideoEmbed } from '@/lib/media/videoEmbed'
import {
  replaceProjectImageMedia,
  uploadAndAttachProjectImage,
} from '@/lib/services/media.service'
import { createSupabaseBrowserClient } from '@/lib/supabase/client'
import type {
  Category,
  EmbedProvider,
  MediaRole,
  ProjectMedia,
  ProjectStatus,
  ProjectWithRelations,
} from '@/types/database'
import { slugify } from '@/utils/slug'

export interface AdminProjectEditorInitialData {
  configured: boolean
  authenticated: boolean
  adminEmail: string | null
  project: ProjectWithRelations | null
  categories: Category[]
}

export function AdminProjectEditorClient({
  initialData,
}: {
  initialData: AdminProjectEditorInitialData
}) {
  const { configured, authenticated, adminEmail, project, categories } =
    initialData
  const router = useRouter()

  const [title, setTitle] = useState(project?.title ?? '')
  const [slug, setSlug] = useState(project?.slug ?? '')
  const [clientName, setClientName] = useState(project?.client_name ?? '')
  const [categoryId, setCategoryId] = useState(project?.category_id ?? '')
  const [projectType, setProjectType] = useState(project?.project_type ?? '')
  const [description, setDescription] = useState(project?.description ?? '')
  const [thumbnailUrl, setThumbnailUrl] = useState(project?.thumbnail_url ?? '')
  const [seoTitle, setSeoTitle] = useState(project?.seo_title ?? '')
  const [seoDescription, setSeoDescription] = useState(
    project?.seo_description ?? '',
  )
  const [ogImageUrl, setOgImageUrl] = useState(project?.og_image_url ?? '')
  const [displayOrder, setDisplayOrder] = useState(project?.display_order ?? 0)
  const [featured, setFeatured] = useState(project?.featured ?? false)
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? 'draft')

  useEffect(() => {
    setTitle(project?.title ?? '')
    setSlug(project?.slug ?? '')
    setClientName(project?.client_name ?? '')
    setCategoryId(project?.category_id ?? '')
    setProjectType(project?.project_type ?? '')
    setDescription(project?.description ?? '')
    setThumbnailUrl(project?.thumbnail_url ?? '')
    setSeoTitle(project?.seo_title ?? '')
    setSeoDescription(project?.seo_description ?? '')
    setOgImageUrl(project?.og_image_url ?? '')
    setDisplayOrder(project?.display_order ?? 0)
    setFeatured(project?.featured ?? false)
    setStatus(project?.status ?? 'draft')
  }, [project?.id])

  // Image upload state
  const [imageRole, setImageRole] = useState<MediaRole>('gallery')
  const [imageCaption, setImageCaption] = useState('')
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [uploadStage, setUploadStage] = useState('')

  // External video state
  const [videoProvider, setVideoProvider] = useState<'auto' | EmbedProvider>(
    'auto',
  )
  const [videoUrl, setVideoUrl] = useState('')
  const [videoPoster, setVideoPoster] = useState('')
  const [videoCaption, setVideoCaption] = useState('')
  const [videoPreview, setVideoPreview] = useState<ParsedVideoEmbed | null>(
    null,
  )

  // Inline media edit state
  const [editingMediaId, setEditingMediaId] = useState<string | null>(null)
  const [editMediaCaption, setEditMediaCaption] = useState('')
  const [editMediaAlt, setEditMediaAlt] = useState('')
  const [editMediaThumb, setEditMediaThumb] = useState('')
  const [editMediaUrl, setEditMediaUrl] = useState('')

  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<ProjectMedia | null>(null)
  const [busyMediaId, setBusyMediaId] = useState<string | null>(null)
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

  if (!project) {
    return (
      <AdminShell adminEmail={adminEmail} configured={configured}>
        <p className="text-sm text-neutral-300">Project not found.</p>
        <Link
          href="/admin/projects"
          className="mt-4 inline-flex items-center gap-1.5 text-xs text-[#00d26a]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Projects</span>
        </Link>
      </AdminShell>
    )
  }

  const saveProjectWithStatus = async (overrideStatus?: ProjectStatus) => {
    const nextStatus = overrideStatus ?? status
    setSaving(true)
    try {
      await unwrapAction(
        adminUpdateProjectFn({
          data: {
            id: project.id,
            data: {
              title,
              slug,
              client_name: clientName.trim() || null,
              category_id: categoryId || null,
              project_type: projectType.trim() || null,
              description: description.trim() || null,
              thumbnail_url: thumbnailUrl.trim() || null,
              seo_title: seoTitle.trim() || null,
              seo_description: seoDescription.trim() || null,
              og_image_url: ogImageUrl.trim() || null,
              display_order: Number(displayOrder) || 0,
              featured,
              status: nextStatus,
            },
          },
        }),
      )
      setStatus(nextStatus)
      notify(
        'success',
        overrideStatus === 'published'
          ? 'Project published to live showcase.'
          : overrideStatus === 'draft'
            ? 'Project saved as draft.'
            : 'Project details updated.',
      )
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to save project.',
      )
    } finally {
      setSaving(false)
    }
  }

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return

    setUploadProgress(5)
    setUploadStage('Starting upload...')
    try {
      const supabase = createSupabaseBrowserClient()
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i]
        const uploaded = await uploadAndAttachProjectImage(supabase, {
          projectId: project.id,
          file,
          mediaRole: imageRole,
          caption: imageCaption.trim() || null,
          displayOrder: project.media.length + i,
          onProgress: (percent, stage) => {
            setUploadProgress(percent)
            setUploadStage(`${file.name}: ${stage}`)
          },
        })
        if (imageRole === 'thumbnail' && !thumbnailUrl) {
          setThumbnailUrl(uploaded.media_url)
        }
      }
      setImageCaption('')
      notify('success', `${files.length} image(s) uploaded to Supabase Storage.`)
      router.refresh()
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

    setBusyMediaId(mediaId)
    setUploadProgress(10)
    setUploadStage('Replacing image...')
    try {
      const supabase = createSupabaseBrowserClient()
      await replaceProjectImageMedia(supabase, {
        mediaId,
        file,
        onProgress: (percent, stage) => {
          setUploadProgress(percent)
          setUploadStage(stage)
        },
      })
      notify('success', 'Image replaced in Supabase Storage.')
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to replace image.',
      )
    } finally {
      setBusyMediaId(null)
      setTimeout(() => {
        setUploadProgress(null)
        setUploadStage('')
      }, 600)
      e.target.value = ''
    }
  }

  const handlePreviewVideo = async () => {
    try {
      const parsed = await unwrapAction(
        adminPreviewVideoEmbedFn({
          data: {
            url: videoUrl,
            thumbnailUrl: videoPoster.trim() ? videoPoster.trim() : null,
          },
        }),
      )
      setVideoPreview(parsed)
      notify(
        'success',
        `Detected ${parsed.fallback.providerLabel} (${parsed.embedId}).`,
      )
    } catch (err) {
      setVideoPreview(null)
      notify('error', err instanceof Error ? err.message : 'Invalid video URL.')
    }
  }

  const handleAttachVideo = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await unwrapAction(
        adminAddVideoEmbedFn({
          data: {
            project_id: project.id,
            media_role: 'gallery',
            media_url: videoUrl,
            embed_provider:
              videoProvider === 'auto' ? undefined : videoProvider,
            thumbnail_url: videoPoster.trim() ? videoPoster.trim() : null,
            caption: videoCaption.trim() ? videoCaption.trim() : null,
            display_order: project.media.length,
          },
        }),
      )
      setVideoUrl('')
      setVideoPoster('')
      setVideoCaption('')
      setVideoPreview(null)
      notify('success', 'External video embed attached.')
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to attach video.',
      )
    }
  }

  const startEditingMedia = (item: ProjectMedia) => {
    setEditingMediaId(item.id)
    setEditMediaCaption(item.caption ?? '')
    setEditMediaAlt(item.alt_text ?? '')
    setEditMediaThumb(item.thumbnail_url ?? '')
    setEditMediaUrl(item.media_url)
  }

  const saveMediaEdits = async (item: ProjectMedia) => {
    setBusyMediaId(item.id)
    try {
      await unwrapAction(
        adminUpdateMediaFn({
          data: {
            id: item.id,
            data: {
              caption: editMediaCaption.trim() || null,
              alt_text: editMediaAlt.trim() || null,
              thumbnail_url: editMediaThumb.trim() || null,
              ...(item.media_type === 'video'
                ? { media_url: editMediaUrl.trim() }
                : {}),
            },
          },
        }),
      )
      setEditingMediaId(null)
      notify('success', 'Media details updated.')
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to update media item.',
      )
    } finally {
      setBusyMediaId(null)
    }
  }

  const handleReorderMedia = async (index: number, dir: -1 | 1) => {
    const target = index + dir
    if (target < 0 || target >= project.media.length) return
    const next = [...project.media]
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)

    await unwrapAction(
      adminReorderMediaFn({
        data: { projectId: project.id, orderedIds: next.map((m) => m.id) },
      }),
    )
    notify('success', 'Media order updated.')
    router.refresh()
  }

  const handleConfirmDeleteMedia = async () => {
    if (!deleteTarget) return
    setBusyMediaId(deleteTarget.id)
    try {
      await unwrapAction(
        adminDeleteMediaFn({
          data: {
            id: deleteTarget.id,
            label: deleteTarget.caption || deleteTarget.media_type,
          },
        }),
      )
      notify('success', 'Media item removed.')
      setDeleteTarget(null)
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to delete media.',
      )
    } finally {
      setBusyMediaId(null)
    }
  }

  return (
    <AdminShell adminEmail={adminEmail} configured={configured}>
      <AdminToast toast={toast} onDismiss={() => setToast(null)} />

      {/* Top Sticky Editor Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#12151c] p-4">
        <div className="flex items-center gap-3">
          <Link
            href="/admin/projects"
            className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-neutral-300 hover:bg-white/5"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Projects</span>
          </Link>
          <div>
            <h1 className="text-base font-semibold text-white">
              {project.title}
            </h1>
            <span className="font-mono text-[11px] text-neutral-500">
              /portfolio/{slug || project.slug}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/portfolio/${project.slug}?preview=true`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-neutral-200 hover:bg-white/10"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Preview</span>
          </Link>
          <button
            type="button"
            disabled={saving}
            onClick={() => saveProjectWithStatus('draft')}
            className="rounded-lg border border-white/10 px-3.5 py-2 text-xs font-medium text-neutral-200 hover:bg-white/5 disabled:opacity-50"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => saveProjectWithStatus()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/15 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving...' : 'Update'}</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              saveProjectWithStatus(
                status === 'published' ? 'draft' : 'published',
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#00d26a] px-4 py-2 text-xs font-semibold text-[#0a0b0d] disabled:opacity-50"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>{status === 'published' ? 'Unpublish' : 'Publish'}</span>
          </button>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Project Details Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void saveProjectWithStatus()
          }}
          className="space-y-4 rounded-xl border border-white/10 bg-[#12151c] p-6 lg:col-span-5"
        >
          <h2 className="text-sm font-semibold text-white">Project Details</h2>

          <div>
            <label className="block text-xs text-neutral-300">Title *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs text-neutral-300">
                SEO Slug *
              </label>
              <button
                type="button"
                onClick={() => setSlug(slugify(title))}
                className="inline-flex items-center gap-1 text-[11px] text-[#00d26a] hover:underline"
              >
                <RefreshCw className="h-3 w-3" />
                <span>Generate from title</span>
              </button>
            </div>
            <input
              type="text"
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 font-mono text-xs text-white focus:border-[#00d26a] focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-neutral-300">
                Client Name
              </label>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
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
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs text-neutral-300">
                Project Type
              </label>
              <input
                type="text"
                value={projectType}
                onChange={(e) => setProjectType(e.target.value)}
                placeholder="Branding"
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-300">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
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
              Cover Image URL
            </label>
            <input
              type="url"
              value={thumbnailUrl}
              onChange={(e) => setThumbnailUrl(e.target.value)}
              placeholder="Upload an image below and click 'Set Cover' or paste URL"
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
            />
            {thumbnailUrl && (
              <div className="mt-2 overflow-hidden rounded-lg border border-white/10 bg-[#0c0e12]">
                <img
                  src={thumbnailUrl}
                  alt="Cover preview"
                  className="max-h-36 w-full object-cover"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs text-neutral-300">
              Description
            </label>
            <textarea
              rows={5}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-neutral-300">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="rounded border-white/20 bg-[#0c0e12]"
            />
            <span>Feature this project on the Home showcase</span>
          </label>

          {/* SEO & Social Sharing Section */}
          <div className="space-y-3 border-t border-white/10 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#00d26a]">
              SEO &amp; Social Sharing
            </h3>
            <div>
              <div className="flex justify-between text-[11px] text-neutral-400">
                <label>Custom SEO Title</label>
                <span>{seoTitle.length}/120</span>
              </div>
              <input
                type="text"
                maxLength={120}
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder={`${title || 'Project'} — Betroverse`}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
              />
            </div>
            <div>
              <div className="flex justify-between text-[11px] text-neutral-400">
                <label>Meta Description</label>
                <span>{seoDescription.length}/160</span>
              </div>
              <textarea
                rows={2}
                maxLength={320}
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                placeholder="Concise search snippet summary (defaults to project description)"
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] text-neutral-400">
                Social Share Image URL (OG Image)
              </label>
              <input
                type="url"
                value={ogImageUrl}
                onChange={(e) => setOgImageUrl(e.target.value)}
                placeholder="Defaults to Cover Image URL if blank"
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-[#00d26a] px-5 py-2.5 text-xs font-semibold text-[#0a0b0d] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </form>

        {/* Media Management Column */}
        <div className="space-y-6 lg:col-span-7">
          {/* Upload Progress Bar */}
          {uploadProgress !== null && (
            <div className="rounded-xl border border-emerald-500/30 bg-[#12151c] p-4">
              <div className="flex items-center justify-between text-xs text-emerald-200">
                <span>{uploadStage}</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  style={{ width: `${uploadProgress}%` }}
                  className="h-full bg-[#00d26a] transition-all duration-300"
                />
              </div>
            </div>
          )}

          {/* Image Upload Card */}
          <div className="rounded-xl border border-white/10 bg-[#12151c] p-6">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <ImagePlus className="h-4 w-4 text-[#00d26a]" />
              <span>Upload Images (Supabase Storage)</span>
            </h2>
            <p className="mt-1 text-xs text-neutral-400">
              Upload poster designs, branding assets, gallery shots, or
              thumbnails (JPEG, PNG, WebP, AVIF, GIF, SVG up to 10 MB).
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] text-neutral-400">
                  Image Role
                </label>
                <select
                  value={imageRole}
                  onChange={(e) => setImageRole(e.target.value as MediaRole)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
                >
                  <option value="gallery">Project Gallery</option>
                  <option value="poster">Poster Design</option>
                  <option value="branding">Branding Image</option>
                  <option value="thumbnail">Thumbnail / Cover</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-neutral-400">
                  Optional Caption
                </label>
                <input
                  type="text"
                  value={imageCaption}
                  onChange={(e) => setImageCaption(e.target.value)}
                  placeholder="Describe this asset..."
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
                />
              </div>
            </div>

            <label className="mt-4 flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#0c0e12] px-4 py-6 text-xs text-neutral-300 hover:border-[#00d26a]">
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={uploadProgress !== null}
                onChange={handleImageUpload}
                className="sr-only"
              />
              <span>
                {uploadProgress !== null
                  ? 'Upload in progress...'
                  : 'Click to upload image file(s)'}
              </span>
            </label>
          </div>

          {/* External Video Embed Card */}
          <form
            onSubmit={handleAttachVideo}
            className="space-y-3 rounded-xl border border-white/10 bg-[#12151c] p-6"
          >
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Film className="h-4 w-4 text-[#00d26a]" />
              <span>Attach External Video URL</span>
            </h2>
            <p className="text-xs text-neutral-400">
              Videos are never uploaded to Storage. Paste an Instagram Reel,
              Instagram Post, YouTube, or Vimeo link.
            </p>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] text-neutral-400">
                  Video Provider
                </label>
                <select
                  value={videoProvider}
                  onChange={(e) =>
                    setVideoProvider(e.target.value as 'auto' | EmbedProvider)
                  }
                  className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
                >
                  <option value="auto">Auto-Detect from URL</option>
                  <option value="instagram_reel">Instagram Reel</option>
                  <option value="instagram_post">Instagram Post</option>
                  <option value="youtube">YouTube</option>
                  <option value="vimeo">Vimeo</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] text-neutral-400">
                  External Video URL *
                </label>
                <div className="mt-1 flex gap-2">
                  <input
                    type="url"
                    required
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    placeholder="https://www.instagram.com/reel/..."
                    className="flex-1 rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handlePreviewVideo}
                    className="rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-neutral-200 hover:bg-white/5"
                  >
                    Validate
                  </button>
                </div>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="url"
                value={videoPoster}
                onChange={(e) => setVideoPoster(e.target.value)}
                placeholder="Fallback thumbnail URL (optional)"
                className="rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
              />
              <input
                type="text"
                value={videoCaption}
                onChange={(e) => setVideoCaption(e.target.value)}
                placeholder="Video caption (optional)"
                className="rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
              />
            </div>

            {videoPreview && (
              <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-[#0c0e12] p-4">
                <p className="text-xs text-emerald-300">
                  Verified:{' '}
                  <strong>{videoPreview.fallback.providerLabel}</strong> (ID:{' '}
                  {videoPreview.embedId} &bull; {videoPreview.defaultAspectRatio})
                </p>
                <div className="max-w-xs">
                  <VideoEmbedPlayer
                    media={{
                      id: 'preview',
                      project_id: project.id,
                      client_id: project.client_id ?? null,
                      media_type: 'video',
                      media_role: 'gallery',
                      media_url: videoPreview.canonicalUrl,
                      original_url: videoPreview.originalUrl,
                      embed_url: videoPreview.embedUrl,
                      thumbnail_url: videoPreview.suggestedThumbnailUrl,
                      embed_provider: videoPreview.provider,
                      embed_id: videoPreview.embedId,
                      title: null,
                      description: null,
                      category_id: null,
                      show_in_portfolio: true,
                      show_in_client_showcase: true,
                      show_in_featured_works: false,
                      featured: false,
                      status: 'published',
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
                      caption: videoCaption || null,
                      metadata: {
                        embedUrl: videoPreview.embedUrl,
                        defaultAspectRatio: videoPreview.defaultAspectRatio,
                      },
                      created_at: new Date().toISOString(),
                    }}
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              className="rounded-lg bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-[#00d26a] hover:text-[#0a0b0d]"
            >
              Add Video Embed
            </button>
          </form>

          {/* Attached Media List */}
          <div className="rounded-xl border border-white/10 bg-[#12151c] p-6">
            <h2 className="text-sm font-semibold text-white">
              Project Media ({project.media.length})
            </h2>

            {project.media.length > 0 ? (
              <ul className="mt-4 space-y-3">
                {project.media.map((item, idx) => {
                  const isEditing = editingMediaId === item.id
                  return (
                    <li
                      key={item.id}
                      className="rounded-xl border border-white/10 bg-[#0c0e12] p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          {item.thumbnail_url || item.media_type === 'image' ? (
                            <img
                              src={item.thumbnail_url ?? item.media_url}
                              alt={item.alt_text ?? 'Media preview'}
                              className="h-12 w-12 shrink-0 rounded-lg object-cover"
                            />
                          ) : (
                            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-white/5 text-[#00d26a]">
                              <Film className="h-5 w-5" />
                            </span>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-white">
                                {item.media_type === 'video'
                                  ? item.embed_provider
                                  : 'Storage Image'}
                              </span>
                              <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#00d26a]">
                                {item.media_role}
                              </span>
                            </div>
                            <p className="mt-0.5 truncate text-[11px] text-neutral-500">
                              {item.caption || item.media_url}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleReorderMedia(idx, -1)}
                            className="rounded p-1.5 text-neutral-400 hover:bg-white/10 disabled:opacity-30"
                            title="Move up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === project.media.length - 1}
                            onClick={() => handleReorderMedia(idx, 1)}
                            className="rounded p-1.5 text-neutral-400 hover:bg-white/10 disabled:opacity-30"
                            title="Move down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          {item.media_type === 'image' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setThumbnailUrl(item.media_url)
                                  notify(
                                    'success',
                                    'Selected as cover image. Click Update/Publish to save.',
                                  )
                                }}
                                className="rounded border border-white/10 px-2 py-1 text-[10px] text-neutral-200 hover:bg-white/10"
                              >
                                Set Cover
                              </button>
                              <label
                                title="Replace image file"
                                className="inline-flex cursor-pointer items-center gap-1 rounded border border-white/10 px-2 py-1 text-[10px] text-neutral-200 hover:bg-white/10"
                              >
                                <Replace className="h-3 w-3" />
                                <span>Replace</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) =>
                                    handleReplaceImage(item.id, e)
                                  }
                                  className="sr-only"
                                />
                              </label>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              isEditing
                                ? setEditingMediaId(null)
                                : startEditingMedia(item)
                            }
                            className="rounded border border-white/10 px-2 py-1 text-[10px] text-neutral-200 hover:bg-white/10"
                          >
                            {isEditing ? 'Close' : 'Edit'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className="rounded p-1.5 text-red-400 hover:bg-red-500/15"
                            title="Delete media"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {isEditing && (
                        <div className="mt-3 grid gap-2.5 border-t border-white/10 pt-3 sm:grid-cols-2">
                          {item.media_type === 'video' && (
                            <input
                              type="url"
                              value={editMediaUrl}
                              onChange={(e) => setEditMediaUrl(e.target.value)}
                              placeholder="External video URL"
                              className="rounded-lg border border-white/10 bg-[#12151c] px-2.5 py-1.5 text-xs text-white sm:col-span-2"
                            />
                          )}
                          <input
                            type="text"
                            value={editMediaCaption}
                            onChange={(e) =>
                              setEditMediaCaption(e.target.value)
                            }
                            placeholder="Caption"
                            className="rounded-lg border border-white/10 bg-[#12151c] px-2.5 py-1.5 text-xs text-white"
                          />
                          <input
                            type="text"
                            value={editMediaAlt}
                            onChange={(e) => setEditMediaAlt(e.target.value)}
                            placeholder="Alt text"
                            className="rounded-lg border border-white/10 bg-[#12151c] px-2.5 py-1.5 text-xs text-white"
                          />
                          <input
                            type="url"
                            value={editMediaThumb}
                            onChange={(e) => setEditMediaThumb(e.target.value)}
                            placeholder="Fallback / thumbnail URL"
                            className="rounded-lg border border-white/10 bg-[#12151c] px-2.5 py-1.5 text-xs text-white sm:col-span-2"
                          />
                          <div className="flex justify-end sm:col-span-2">
                            <button
                              type="button"
                              disabled={busyMediaId === item.id}
                              onClick={() => saveMediaEdits(item)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#00d26a] px-3 py-1.5 text-xs font-semibold text-[#0a0b0d]"
                            >
                              <Check className="h-3.5 w-3.5" />
                              <span>Save Media</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            ) : (
              <p className="mt-3 text-xs text-neutral-500">
                No images or external video embeds attached yet.
              </p>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete media item?"
        description="This removes the media entry from the project (and deletes the image from Supabase Storage if hosted there)."
        confirmLabel="Delete Media"
        busy={Boolean(deleteTarget && busyMediaId === deleteTarget.id)}
        onConfirm={handleConfirmDeleteMedia}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminShell>
  )
}

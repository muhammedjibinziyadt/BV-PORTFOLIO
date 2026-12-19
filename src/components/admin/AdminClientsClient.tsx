'use client'

import Link from 'next/link'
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
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  AdminAuthRequiredCard,
  AdminToast,
  ConfirmDialog,
  type ToastMessage,
} from '@/components/admin/AdminFeedback'
import { AdminShell } from '@/components/admin/AdminShell'
import { VideoEmbedPlayer } from '@/components/portfolio/VideoEmbedPlayer'
import { uploadProjectImageToStorage } from '@/lib/media/imageStorage'
import { uploadAndAttachProjectImage } from '@/lib/media/clientMediaActions'
import {
  getVideoProviderLabel,
  parseVideoEmbedUrl,
  type ParsedVideoEmbed,
} from '@/lib/media/videoEmbed'
import { unwrapAction } from '@/lib/server/actionClient'
import {
  adminAddClientVideoFn,
  adminDeleteMediaFn,
  adminEnsureClientProjectFn,
  adminUpdateClientFn,
  adminUpdateMediaFn,
  type AdminClientsState,
} from '@/lib/server/admin.functions'
import type { ProjectMediaWithProject } from '@/lib/services/media.service'
import type {
  ClientStatus,
  MediaPublishStatus,
  MediaRole,
} from '@/types/database'

function parseMetricInput(raw: string): number | null {
  const trimmed = raw.trim()
  if (!trimmed) return null
  const num = Number(trimmed)
  if (!Number.isFinite(num) || num < 0) return null
  return Math.floor(num)
}

function getInitials(name: string): string {
  return name
    .split(/[\s-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function AdminClientsClient({
  initialData,
  defaultOpenAddWork = false,
}: {
  initialData: AdminClientsState
  defaultOpenAddWork?: boolean
}) {
  const {
    configured,
    authenticated,
    adminEmail,
    adminRole,
    migrationPending = false,
    schemaError = null,
    initialClientSlug = null,
    clients,
    mediaItems,
    projects,
    categories,
  } = initialData
  const router = useRouter()

  const initialMatchedClient = initialClientSlug
    ? clients.find((c) => c.slug === initialClientSlug)
    : undefined
  const [selectedClientId, setSelectedClientId] = useState(
    initialMatchedClient?.id ?? clients[0]?.id ?? '',
  )
  const [addWorkOpen, setAddWorkOpen] = useState(Boolean(defaultOpenAddWork))

  useEffect(() => {
    if (!initialClientSlug) return
    const match = clients.find((c) => c.slug === initialClientSlug)
    if (match && match.id !== selectedClientId) {
      setSelectedClientId(match.id)
    }
  }, [initialClientSlug, clients, selectedClientId])

  const selectedClient =
    clients.find((c) => c.id === selectedClientId) ?? clients[0] ?? null

  const handleSelectClient = (client: (typeof clients)[number]) => {
    setSelectedClientId(client.id)
    router.replace(`/admin/clients?client=${encodeURIComponent(client.slug)}`, {
      scroll: false,
    })
  }

  // Client profile editing state synced with selected client
  const [clientLogoUrl, setClientLogoUrl] = useState('')
  const [clientIndustry, setClientIndustry] = useState('')
  const [clientDesc, setClientDesc] = useState('')
  const [clientCats, setClientCats] = useState('')
  const [clientStatus, setClientStatus] = useState<ClientStatus>('active')
  const [clientOrder, setClientOrder] = useState(0)
  const [uploadingLogo, setUploadingLogo] = useState(false)

  useEffect(() => {
    if (!selectedClient) return
    setClientLogoUrl(selectedClient.logo_url ?? '')
    setClientIndustry(selectedClient.industry ?? '')
    setClientDesc(selectedClient.short_description ?? '')
    setClientCats((selectedClient.work_categories ?? []).join(', '))
    setClientStatus(selectedClient.status)
    setClientOrder(selectedClient.display_order)
  }, [selectedClient?.id])

  // Poster / Design upload state
  const [workMode, setWorkMode] = useState<'image' | 'video'>('image')
  const [posterTitle, setPosterTitle] = useState('')
  const [posterDesc, setPosterDesc] = useState('')
  const [posterRole, setPosterRole] = useState<MediaRole>('poster')
  const [posterCategoryId, setPosterCategoryId] = useState('')
  const [posterStatus, setPosterStatus] =
    useState<MediaPublishStatus>('published')
  const [posterShowPortfolio, setPosterShowPortfolio] = useState(true)
  const [posterShowClient, setPosterShowClient] = useState(true)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [uploadStage, setUploadStage] = useState('')

  // External video upload + verified metrics state
  const [videoUrl, setVideoUrl] = useState('')
  const [detectedVideo, setDetectedVideo] = useState<ParsedVideoEmbed | null>(
    null,
  )
  const [videoUrlError, setVideoUrlError] = useState<string | null>(null)
  const [videoTitle, setVideoTitle] = useState('')
  const [videoDesc, setVideoDesc] = useState('')
  const [videoCategoryId, setVideoCategoryId] = useState('')
  const [videoThumbUrl, setVideoThumbUrl] = useState('')
  const [uploadingVideoThumb, setUploadingVideoThumb] = useState(false)
  const [videoStatus, setVideoStatus] =
    useState<MediaPublishStatus>('published')
  const [videoShowPortfolio, setVideoShowPortfolio] = useState(true)
  const [videoShowClient, setVideoShowClient] = useState(true)
  const [videoShowFeatured, setVideoShowFeatured] = useState(false)
  const [videoOrder, setVideoOrder] = useState(0)
  const [viewsInput, setViewsInput] = useState('')
  const [likesInput, setLikesInput] = useState('')
  const [commentsInput, setCommentsInput] = useState('')
  const [followersInput, setFollowersInput] = useState('')
  const [measuredAtInput, setMeasuredAtInput] = useState('')
  const [verifiedByInput, setVerifiedByInput] = useState('')

  // Filter & editing works list
  const [workFilter, setWorkFilter] = useState<
    'all' | 'image' | 'video' | 'featured' | 'draft'
  >('all')
  const [workSearch, setWorkSearch] = useState('')
  const [editingItem, setEditingItem] =
    useState<ProjectMediaWithProject | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [editUrl, setEditUrl] = useState('')
  const [editThumb, setEditThumb] = useState('')
  const [editCategoryId, setEditCategoryId] = useState('')
  const [editRole, setEditRole] = useState<MediaRole>('poster')
  const [editStatus, setEditStatus] = useState<MediaPublishStatus>('published')
  const [editShowPortfolio, setEditShowPortfolio] = useState(true)
  const [editShowClient, setEditShowClient] = useState(true)
  const [editShowFeatured, setEditShowFeatured] = useState(false)
  const [editViews, setEditViews] = useState('')
  const [editLikes, setEditLikes] = useState('')
  const [editComments, setEditComments] = useState('')
  const [editFollowers, setEditFollowers] = useState('')
  const [editMeasuredAt, setEditMeasuredAt] = useState('')
  const [editVerifiedBy, setEditVerifiedBy] = useState('')

  const [previewVideo, setPreviewVideo] =
    useState<ProjectMediaWithProject | null>(null)
  const [previewImage, setPreviewImage] =
    useState<ProjectMediaWithProject | null>(null)
  const [deleteTarget, setDeleteTarget] =
    useState<ProjectMediaWithProject | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [toast, setToast] = useState<ToastMessage | null>(null)

  const notify = (type: 'success' | 'error', text: string) => {
    setToast({ id: Date.now(), type, text })
  }

  const clientWorks = useMemo(() => {
    if (!selectedClient) return []
    const lowerName = selectedClient.name.trim().toLowerCase()
    const clientProjectIds = new Set(
      projects
        .filter(
          (p) =>
            p.client_id === selectedClient.id ||
            (!p.client_id &&
              p.client_name?.trim().toLowerCase() === lowerName),
        )
        .map((p) => p.id),
    )

    const q = workSearch.trim().toLowerCase()
    return mediaItems
      .filter((m) =>
        m.client_id
          ? m.client_id === selectedClient.id
          : clientProjectIds.has(m.project_id),
      )
      .filter((m) => {
        if (workFilter === 'image' && m.media_type !== 'image') return false
        if (workFilter === 'video' && m.media_type !== 'video') return false
        if (workFilter === 'featured' && !m.show_in_featured_works) return false
        if (workFilter === 'draft' && m.status !== 'draft') return false
        if (q) {
          const hay = [
            m.title,
            m.caption,
            m.description,
            m.media_role,
            m.embed_provider,
            m.category?.name,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
  }, [selectedClient, projects, mediaItems, workFilter, workSearch])

  if (configured && !authenticated) {
    return (
      <AdminShell adminEmail={null} configured={configured}>
        <AdminAuthRequiredCard />
      </AdminShell>
    )
  }

  const handleSaveClientProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedClient) return
    setBusyId('save-client')
    try {
      const parsedCategories = clientCats
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)

      await unwrapAction(
        adminUpdateClientFn({
          data: {
            id: selectedClient.id,
            data: {
              logo_url: clientLogoUrl.trim() || null,
              industry: clientIndustry.trim() || null,
              short_description: clientDesc.trim() || null,
              work_categories: parsedCategories,
              status: clientStatus,
              display_order: Number(clientOrder) || 0,
            },
          },
        }),
      )
      notify('success', `Saved profile settings for ${selectedClient.name}.`)
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to update client profile.',
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleUploadClientLogo = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0]
    if (!file || !selectedClient) return
    setUploadingLogo(true)
    try {
      const project = await unwrapAction(
        adminEnsureClientProjectFn({
          data: { clientId: selectedClient.id },
        }),
      )
      const uploaded = await uploadProjectImageToStorage(
        project.id,
        file,
      )
      setClientLogoUrl(uploaded.publicUrl)
      notify('success', 'Client logo uploaded. Click Save Client Profile to persist.')
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Logo upload failed.',
      )
    } finally {
      setUploadingLogo(false)
      e.target.value = ''
    }
  }

  const handlePosterUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const files = e.target.files
    if (!files || files.length === 0 || !selectedClient) return

    setUploadProgress(10)
    setUploadStage(`Preparing ${selectedClient.name} project...`)
    try {
      const containerProject = await unwrapAction(
        adminEnsureClientProjectFn({
          data: {
            clientId: selectedClient.id,
            categoryId: posterCategoryId || null,
          },
        }),
      )
      for (let i = 0; i < files.length; i += 1) {
        const file = files[i]
        const fallbackTitle =
          posterTitle.trim() ||
          file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ')
        await uploadAndAttachProjectImage({
          projectId: containerProject.id,
          clientId: selectedClient.id,
          file,
          mediaRole: posterRole,
          title: fallbackTitle,
          description: posterDesc.trim() || null,
          categoryId: posterCategoryId || null,
          showInPortfolio: posterShowPortfolio,
          showInClientShowcase: posterShowClient,
          status: posterStatus,
          caption: fallbackTitle,
          displayOrder: clientWorks.length + i,
          onProgress: (p, s) => {
            setUploadProgress(p)
            setUploadStage(`${file.name}: ${s}`)
          },
        })
      }
      setPosterTitle('')
      setPosterDesc('')
      notify(
        'success',
        `${files.length} creative work(s) attached to ${selectedClient.name}.`,
      )
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Creative upload failed.',
      )
    } finally {
      setTimeout(() => {
        setUploadProgress(null)
        setUploadStage('')
      }, 600)
      e.target.value = ''
    }
  }

  const handleVideoUrlChange = (raw: string) => {
    setVideoUrl(raw)
    if (!raw.trim()) {
      setDetectedVideo(null)
      setVideoUrlError(null)
      return
    }
    try {
      const parsed = parseVideoEmbedUrl(raw, videoThumbUrl.trim() || null)
      setDetectedVideo(parsed)
      setVideoUrlError(null)
    } catch (err) {
      setDetectedVideo(null)
      setVideoUrlError(err instanceof Error ? err.message : 'Invalid URL.')
    }
  }

  const handleUploadVideoThumbnail = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0]
    if (!file || !selectedClient) return
    setUploadingVideoThumb(true)
    try {
      const project = await unwrapAction(
        adminEnsureClientProjectFn({
          data: { clientId: selectedClient.id },
        }),
      )
      const uploaded = await uploadProjectImageToStorage(
        project.id,
        file,
      )
      setVideoThumbUrl(uploaded.publicUrl)
      notify('success', 'Custom video thumbnail uploaded.')
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Thumbnail upload failed.',
      )
    } finally {
      setUploadingVideoThumb(false)
      e.target.value = ''
    }
  }

  const handleAddClientVideo = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedClient || !detectedVideo) {
      notify(
        'error',
        videoUrlError || 'Paste a valid Instagram, YouTube, or Vimeo URL.',
      )
      return
    }
    setBusyId('add-video')
    try {
      await unwrapAction(
        adminAddClientVideoFn({
          data: {
            client_id: selectedClient.id,
            media_role: 'gallery',
            media_url: videoUrl,
            embed_provider: detectedVideo.provider,
            title: videoTitle.trim() || null,
            description: videoDesc.trim() || null,
            category_id: videoCategoryId || null,
            thumbnail_url: videoThumbUrl.trim() || null,
            show_in_portfolio: videoShowPortfolio,
            show_in_client_showcase: videoShowClient,
            show_in_featured_works: videoShowFeatured,
            featured: videoShowFeatured,
            status: videoStatus,
            display_order: Number(videoOrder) || 0,
            verified_views: parseMetricInput(viewsInput),
            verified_likes: parseMetricInput(likesInput),
            verified_comments: parseMetricInput(commentsInput),
            followers_gained: parseMetricInput(followersInput),
            metrics_measured_at: measuredAtInput.trim() || null,
            metrics_verified_by: verifiedByInput.trim() || null,
          },
        }),
      )
      notify(
        'success',
        `${detectedVideo.fallback.providerLabel} added under ${selectedClient.name}.`,
      )
      setVideoUrl('')
      setDetectedVideo(null)
      setVideoUrlError(null)
      setVideoTitle('')
      setVideoDesc('')
      setVideoThumbUrl('')
      setVideoShowFeatured(false)
      setViewsInput('')
      setLikesInput('')
      setCommentsInput('')
      setFollowersInput('')
      setMeasuredAtInput('')
      setVerifiedByInput('')
      setVideoOrder(clientWorks.length + 1)
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to save client video.',
      )
    } finally {
      setBusyId(null)
    }
  }

  const startEditWork = (item: ProjectMediaWithProject) => {
    setEditingItem(item)
    setEditTitle(item.title ?? item.caption ?? '')
    setEditDesc(item.description ?? '')
    setEditUrl(item.original_url ?? item.media_url)
    setEditThumb(item.thumbnail_url ?? '')
    setEditCategoryId(item.category_id ?? '')
    setEditRole(item.media_role)
    setEditStatus(item.status)
    setEditShowPortfolio(item.show_in_portfolio)
    setEditShowClient(item.show_in_client_showcase)
    setEditShowFeatured(item.show_in_featured_works)
    setEditViews(item.verified_views != null ? String(item.verified_views) : '')
    setEditLikes(item.verified_likes != null ? String(item.verified_likes) : '')
    setEditComments(
      item.verified_comments != null ? String(item.verified_comments) : '',
    )
    setEditFollowers(
      item.followers_gained != null ? String(item.followers_gained) : '',
    )
    setEditMeasuredAt(item.metrics_measured_at ?? '')
    setEditVerifiedBy(item.metrics_verified_by ?? '')
  }

  const handleSaveEditWork = async () => {
    if (!editingItem) return
    setBusyId(editingItem.id)
    try {
      await unwrapAction(
        adminUpdateMediaFn({
          data: {
            id: editingItem.id,
            data: {
              title: editTitle.trim() || null,
              caption: editTitle.trim() || null,
              description: editDesc.trim() || null,
              category_id: editCategoryId || null,
              media_role: editRole,
              thumbnail_url: editThumb.trim() || null,
              status: editStatus,
              show_in_portfolio: editShowPortfolio,
              show_in_client_showcase: editShowClient,
              ...(editingItem.media_type === 'video'
                ? {
                    media_url: editUrl.trim(),
                    show_in_featured_works: editShowFeatured,
                    featured: editShowFeatured,
                    verified_views: parseMetricInput(editViews),
                    verified_likes: parseMetricInput(editLikes),
                    verified_comments: parseMetricInput(editComments),
                    followers_gained: parseMetricInput(editFollowers),
                    metrics_measured_at: editMeasuredAt.trim() || null,
                    metrics_verified_by: editVerifiedBy.trim() || null,
                  }
                : {}),
            },
          },
        }),
      )
      setEditingItem(null)
      notify('success', 'Client creative work updated.')
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to update creative work.',
      )
    } finally {
      setBusyId(null)
    }
  }

  const handleQuickUpdate = async (
    item: ProjectMediaWithProject,
    payload: Record<string, unknown>,
    message: string,
  ) => {
    setBusyId(item.id)
    try {
      await unwrapAction(
        adminUpdateMediaFn({ data: { id: item.id, data: payload } }),
      )
      notify('success', message)
      router.refresh()
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Update failed.')
    } finally {
      setBusyId(null)
    }
  }

  const handleReorderWork = async (
    item: ProjectMediaWithProject,
    dir: -1 | 1,
  ) => {
    const idx = clientWorks.findIndex((w) => w.id === item.id)
    const targetIdx = idx + dir
    if (idx < 0 || targetIdx < 0 || targetIdx >= clientWorks.length) return
    const sibling = clientWorks[targetIdx]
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
      notify('success', 'Display order updated.')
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
            label: deleteTarget.title || deleteTarget.caption || 'client work',
          },
        }),
      )
      setDeleteTarget(null)
      notify('success', 'Client work deleted.')
      router.refresh()
    } catch (err) {
      notify(
        'error',
        err instanceof Error ? err.message : 'Failed to delete work.',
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
            Client Portfolio &amp; Works Manager
          </h1>
          <p className="mt-1 text-xs text-neutral-400">
            Select any Betroverse client to manage logos, upload posters/designs,
            attach external videos, control visibility, and enter verified metrics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedClient && (
            <button
              type="button"
              onClick={() => setAddWorkOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00d26a] px-3.5 py-2 text-xs font-semibold text-[#0a0b0d] hover:bg-[#00e676]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{addWorkOpen ? 'Hide Upload Form' : 'Add New Work'}</span>
            </button>
          )}
          <Link
            href="/clients"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-medium text-neutral-200 hover:bg-white/10"
          >
            <Globe className="h-3.5 w-3.5 text-[#00d26a]" />
            <span>View Public /clients</span>
          </Link>
        </div>
      </div>

      {schemaError && (
        <div
          role="alert"
          className="mt-5 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-5 text-xs text-amber-100"
        >
          <p className="font-semibold text-amber-300">
            Database Error Loading Client Works
          </p>
          <p className="mt-1.5 text-amber-100/90">
            Could not load Client Works data cleanly from MongoDB. Check your{' '}
            <code>MONGODB_URI</code> configuration and click Re-check Database.
          </p>
          <p className="mt-2 rounded-lg bg-black/40 px-3 py-2 font-mono text-[11px] text-amber-200">
            {schemaError}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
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

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left Column: 14 Client Selector List */}
        <aside className="rounded-2xl border border-white/10 bg-[#12151c] p-4 lg:col-span-4">
          <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
            Select Client ({clients.length})
          </p>
          <div className="mt-3 max-h-[680px] space-y-1.5 overflow-y-auto pr-1">
            {clients.map((c) => {
              const active = selectedClient?.id === c.id
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleSelectClient(c)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                    active
                      ? 'bg-[#00d26a]/15 text-white ring-1 ring-[#00d26a]/60'
                      : 'text-neutral-300 hover:bg-white/5'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#0c0e12] font-mono text-[11px] font-semibold text-[#b8ff3b]">
                      {c.logo_url ? (
                        <img
                          src={c.logo_url}
                          alt={c.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        getInitials(c.name)
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">{c.name}</p>
                      <p className="truncate text-[10px] text-neutral-400">
                        {c.published_media_count} published &bull;{' '}
                        {c.featured_videos_count} featured
                      </p>
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[9px] uppercase ${
                      c.status === 'active'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-neutral-500/20 text-neutral-400'
                    }`}
                  >
                    {c.status}
                  </span>
                </button>
              )
            })}
            {clients.length === 0 && (
              <p className="p-4 text-xs text-neutral-400">
                No client records found in MongoDB yet.
              </p>
            )}
          </div>
        </aside>

        {/* Right Column: Selected Client Workspace */}
        {selectedClient && (
          <div className="space-y-6 lg:col-span-8">
            {/* Client Profile Editor Card */}
            <form
              onSubmit={handleSaveClientProfile}
              className="rounded-2xl border border-white/10 bg-[#12151c] p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    {selectedClient.name}
                  </h2>
                  <span className="font-mono text-[11px] text-neutral-400">
                    /clients/{selectedClient.slug}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/clients/${selectedClient.slug}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-neutral-200 hover:bg-white/10"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Open Client Page</span>
                  </Link>
                  <button
                    type="submit"
                    disabled={busyId === 'save-client'}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#00d26a] px-3.5 py-1.5 text-xs font-semibold text-[#0a0b0d] disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Save Profile</span>
                  </button>
                </div>
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-medium text-neutral-400">
                    Client Logo URL or Upload
                  </label>
                  <div className="mt-1 flex gap-2">
                    <input
                      type="url"
                      value={clientLogoUrl}
                      onChange={(e) => setClientLogoUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
                    />
                    <label className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-neutral-200 hover:bg-white/10">
                      <ImagePlus className="h-3.5 w-3.5 text-[#00d26a]" />
                      <span>{uploadingLogo ? '...' : 'Upload'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                        disabled={uploadingLogo}
                        onChange={handleUploadClientLogo}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-neutral-400">
                    Industry
                  </label>
                  <input
                    type="text"
                    value={clientIndustry}
                    onChange={(e) => setClientIndustry(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-neutral-400">
                    Short Description
                  </label>
                  <textarea
                    rows={2}
                    value={clientDesc}
                    onChange={(e) => setClientDesc(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-neutral-400">
                    Work Categories (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={clientCats}
                    onChange={(e) => setClientCats(e.target.value)}
                    placeholder="Branding, Posters, Social Media"
                    className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-neutral-400">
                      Status
                    </label>
                    <select
                      value={clientStatus}
                      onChange={(e) =>
                        setClientStatus(e.target.value as ClientStatus)
                      }
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
                    >
                      <option value="active">Active (Public)</option>
                      <option value="inactive">Hidden</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-neutral-400">
                      Display Order
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={clientOrder}
                      onChange={(e) => setClientOrder(Number(e.target.value))}
                      className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>
              </div>
            </form>

            {/* Add Work Under Selected Client */}
            {addWorkOpen ? (
            <div className="rounded-2xl border border-white/10 bg-[#12151c] p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                <h2 className="text-sm font-semibold text-white">
                  Add Creative Work for {selectedClient.name}
                </h2>
                <div className="flex items-center gap-2">
                  <div className="flex rounded-lg border border-white/10 bg-[#0c0e12] p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => setWorkMode('image')}
                      className={`rounded-md px-3 py-1 font-medium ${
                        workMode === 'image'
                          ? 'bg-[#00d26a] text-[#0a0b0d]'
                          : 'text-neutral-300'
                      }`}
                    >
                      Posters
                    </button>
                    <button
                      type="button"
                      onClick={() => setWorkMode('video')}
                      className={`rounded-md px-3 py-1 font-medium ${
                        workMode === 'video'
                          ? 'bg-[#00d26a] text-[#0a0b0d]'
                          : 'text-neutral-300'
                      }`}
                    >
                      Videos
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAddWorkOpen(false)}
                    className="rounded-lg border border-white/10 p-1.5 text-neutral-400 hover:text-white"
                    title="Close upload form"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {workMode === 'image' ? (
                <div className="mt-4 space-y-4">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <input
                      type="text"
                      value={posterTitle}
                      onChange={(e) => setPosterTitle(e.target.value)}
                      placeholder="Work title / caption (optional)"
                      className="rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
                    />
                    <select
                      value={posterRole}
                      onChange={(e) => setPosterRole(e.target.value as MediaRole)}
                      className="rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
                    >
                      <option value="poster">Poster</option>
                      <option value="gallery">Image / Design (shown in Posters)</option>
                      <option value="branding">Branding / Artwork (shown in Posters)</option>
                      <option value="thumbnail">Thumbnail / Cover</option>
                    </select>
                    <select
                      value={posterCategoryId}
                      onChange={(e) => setPosterCategoryId(e.target.value)}
                      className="rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
                    >
                      <option value="">No category</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <input
                    type="text"
                    value={posterDesc}
                    onChange={(e) => setPosterDesc(e.target.value)}
                    placeholder="Short campaign description (optional)"
                    className="w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
                  />

                  <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-300">
                    <select
                      value={posterStatus}
                      onChange={(e) =>
                        setPosterStatus(e.target.value as MediaPublishStatus)
                      }
                      className="rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-1.5 text-xs text-white"
                    >
                      <option value="published">Published</option>
                      <option value="draft">Draft (Hidden)</option>
                    </select>
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={posterShowClient}
                        onChange={(e) => setPosterShowClient(e.target.checked)}
                        className="accent-[#00d26a]"
                      />
                      <span>Client Showcase Visibility</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={posterShowPortfolio}
                        onChange={(e) =>
                          setPosterShowPortfolio(e.target.checked)
                        }
                        className="accent-[#00d26a]"
                      />
                      <span>Public Portfolio Visibility</span>
                    </label>
                  </div>

                  <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#0c0e12] px-4 py-6 text-center hover:border-[#00d26a]/60">
                    <ImagePlus className="h-6 w-6 text-[#00d26a]" />
                    <span className="mt-2 text-xs font-medium text-white">
                      Upload Posters, Branding or Social Creatives (JPEG, PNG, WebP, AVIF)
                    </span>
                    <span className="mt-1 text-[11px] text-neutral-400">
                      Published posters appear automatically in the public gallery under Posters &amp; All Works
                    </span>
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                      onChange={handlePosterUpload}
                      className="sr-only"
                    />
                  </label>

                  {uploadProgress !== null && (
                    <div className="space-y-1 text-xs text-neutral-300">
                      <div className="flex justify-between">
                        <span>{uploadStage}</span>
                        <span>{uploadProgress}%</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full bg-[#00d26a] transition-all"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleAddClientVideo} className="mt-4 space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-medium text-neutral-400">
                        External Video URL (Instagram Reel / Post, YouTube, Shorts, Vimeo)
                      </label>
                      <input
                        type="url"
                        required
                        value={videoUrl}
                        onChange={(e) => handleVideoUrlChange(e.target.value)}
                        placeholder="https://www.instagram.com/reel/..."
                        className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white focus:border-[#00d26a] focus:outline-none"
                      />
                      {detectedVideo && (
                        <div className="mt-2 space-y-3">
                          <div className="flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-medium text-[#00d26a]">
                              Detected: {detectedVideo.fallback.providerLabel}
                            </span>
                            <span className="font-mono text-neutral-300">
                              Shortcode / ID: {detectedVideo.embedId}
                            </span>
                          </div>
                          <div className="max-w-[300px]">
                            <VideoEmbedPlayer
                              key={`${detectedVideo.provider}-${detectedVideo.embedId}`}
                              dark
                              autoActivate
                              media={{
                                id: 'client-live-preview',
                                project_id: selectedClient.id,
                                client_id: selectedClient.id,
                                media_type: 'video',
                                media_role: 'gallery',
                                media_url: detectedVideo.canonicalUrl,
                                original_url: detectedVideo.originalUrl,
                                embed_url: detectedVideo.embedUrl,
                                thumbnail_url:
                                  videoThumbUrl.trim() ||
                                  detectedVideo.suggestedThumbnailUrl,
                                embed_provider: detectedVideo.provider,
                                embed_id: detectedVideo.embedId,
                                title: videoTitle.trim() || null,
                                description: videoDesc.trim() || null,
                                category_id: videoCategoryId || null,
                                show_in_portfolio: videoShowPortfolio,
                                show_in_client_showcase: videoShowClient,
                                show_in_featured_works: videoShowFeatured,
                                featured: videoShowFeatured,
                                status: videoStatus,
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
                                caption: videoTitle.trim() || null,
                                display_order: 0,
                                metadata: {
                                  embedUrl: detectedVideo.embedUrl,
                                  defaultAspectRatio:
                                    detectedVideo.defaultAspectRatio,
                                },
                                created_at: new Date().toISOString(),
                              }}
                            />
                          </div>
                        </div>
                      )}
                      {videoUrlError && (
                        <p className="mt-1 text-[11px] text-red-400">
                          {videoUrlError}
                        </p>
                      )}
                    </div>

                    <input
                      type="text"
                      value={videoTitle}
                      onChange={(e) => setVideoTitle(e.target.value)}
                      placeholder="Video title"
                      className="rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
                    />
                    <select
                      value={videoCategoryId}
                      onChange={(e) => setVideoCategoryId(e.target.value)}
                      className="rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
                    >
                      <option value="">No category</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="url"
                      value={videoThumbUrl}
                      onChange={(e) => setVideoThumbUrl(e.target.value)}
                      placeholder="Custom fallback thumbnail URL (optional)"
                      className="w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
                    />
                    <label className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-xs text-neutral-200 hover:bg-white/10">
                      <ImagePlus className="h-3.5 w-3.5 text-[#00d26a]" />
                      <span>{uploadingVideoThumb ? '...' : 'Upload Thumb'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                        disabled={uploadingVideoThumb}
                        onChange={handleUploadVideoThumbnail}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  <textarea
                    rows={2}
                    value={videoDesc}
                    onChange={(e) => setVideoDesc(e.target.value)}
                    placeholder="Campaign description (optional)"
                    className="w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
                  />

                  {/* Verified Performance Metrics (strictly optional admin-entered stats) */}
                  <div className="rounded-xl border border-white/10 bg-[#0c0e12] p-3.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#b8ff3b]">
                      Verified Performance Metrics (Optional — Leave blank if unverified)
                    </p>
                    <div className="mt-2.5 grid gap-2.5 sm:grid-cols-3">
                      <input
                        type="number"
                        min={0}
                        value={viewsInput}
                        onChange={(e) => setViewsInput(e.target.value)}
                        placeholder="Verified views"
                        className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
                      />
                      <input
                        type="number"
                        min={0}
                        value={likesInput}
                        onChange={(e) => setLikesInput(e.target.value)}
                        placeholder="Likes"
                        className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
                      />
                      <input
                        type="number"
                        min={0}
                        value={commentsInput}
                        onChange={(e) => setCommentsInput(e.target.value)}
                        placeholder="Comments"
                        className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
                      />
                      <input
                        type="number"
                        min={0}
                        value={followersInput}
                        onChange={(e) => setFollowersInput(e.target.value)}
                        placeholder="Followers gained"
                        className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
                      />
                      <input
                        type="date"
                        value={measuredAtInput}
                        onChange={(e) => setMeasuredAtInput(e.target.value)}
                        className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={verifiedByInput}
                        onChange={(e) => setVerifiedByInput(e.target.value)}
                        placeholder="Verified by (e.g. Meta Insights)"
                        className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
                      />
                    </div>
                  </div>

                  {/* Independent Visibility Controls */}
                  <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-300">
                    <select
                      value={videoStatus}
                      onChange={(e) =>
                        setVideoStatus(e.target.value as MediaPublishStatus)
                      }
                      className="rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-1.5 text-xs text-white"
                    >
                      <option value="published">Published</option>
                      <option value="draft">Draft</option>
                    </select>
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={videoShowClient}
                        onChange={(e) => setVideoShowClient(e.target.checked)}
                        className="accent-[#00d26a]"
                      />
                      <span>Client Showcase</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={videoShowPortfolio}
                        onChange={(e) =>
                          setVideoShowPortfolio(e.target.checked)
                        }
                        className="accent-[#00d26a]"
                      />
                      <span>Public Portfolio</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 font-semibold text-[#b8ff3b]">
                      <input
                        type="checkbox"
                        checked={videoShowFeatured}
                        onChange={(e) => setVideoShowFeatured(e.target.checked)}
                        className="accent-[#00d26a]"
                      />
                      <span>Mark as Featured / Viral Work</span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={busyId === 'add-video'}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#00d26a] px-4 py-2 text-xs font-semibold text-[#0a0b0d] disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Save Video under {selectedClient.name}</span>
                  </button>
                </form>
              )}
            </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-white/15 bg-[#12151c] p-4">
                <div>
                  <p className="text-xs font-semibold text-white">
                    Upload Posters or Attach Reels for {selectedClient.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-400">
                    Add creative images, Instagram Reels, YouTube/Vimeo videos, and verified metrics.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAddWorkOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#00d26a] px-3.5 py-2 text-xs font-semibold text-[#0a0b0d] hover:bg-[#00e676]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add New Work</span>
                </button>
              </div>
            )}

            {/* Selected Client Works Management List */}
            <div className="rounded-2xl border border-white/10 bg-[#12151c] p-5">
              <div className="flex flex-col justify-between gap-3 border-b border-white/10 pb-4 sm:flex-row sm:items-center">
                <h2 className="text-sm font-semibold text-white">
                  Works for {selectedClient.name} ({clientWorks.length})
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
                    <input
                      type="search"
                      value={workSearch}
                      onChange={(e) => setWorkSearch(e.target.value)}
                      placeholder="Filter works..."
                      className="rounded-lg border border-white/10 bg-[#0c0e12] py-1.5 pl-8 pr-3 text-xs text-white"
                    />
                  </div>
                  <select
                    value={workFilter}
                    onChange={(e) =>
                      setWorkFilter(
                        e.target.value as
                          | 'all'
                          | 'image'
                          | 'video'
                          | 'featured'
                          | 'draft',
                      )
                    }
                    className="rounded-lg border border-white/10 bg-[#0c0e12] px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="all">All Works</option>
                    <option value="image">Posters</option>
                    <option value="video">Videos</option>
                    <option value="featured">Featured / Viral Only</option>
                    <option value="draft">Drafts Only</option>
                  </select>
                </div>
              </div>

              {clientWorks.length > 0 ? (
                <div className="mt-4 space-y-3">
                  {clientWorks.map((item, idx) => {
                    const isEditing = editingItem?.id === item.id
                    const previewThumb = item.thumbnail_url || item.media_url
                    return (
                      <div
                        key={item.id}
                        className="rounded-xl border border-white/10 bg-[#0c0e12] p-3.5"
                      >
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[#12151c]">
                              {previewThumb ? (
                                <img
                                  src={previewThumb}
                                  alt={item.title || item.caption || 'Work'}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full items-center justify-center text-neutral-500">
                                  <Film className="h-5 w-5" />
                                </div>
                              )}
                            </div>

                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate text-xs font-semibold text-white">
                                  {item.title ||
                                    item.caption ||
                                    `${selectedClient.name} ${item.media_type}`}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[9px] font-medium uppercase ${
                                    item.status === 'published'
                                      ? 'bg-emerald-500/15 text-emerald-300'
                                      : 'bg-amber-500/15 text-amber-300'
                                  }`}
                                >
                                  {item.status}
                                </span>
                                {item.show_in_featured_works && (
                                  <span className="inline-flex items-center gap-1 rounded-full bg-[#b8ff3b] px-2 py-0.5 text-[9px] font-semibold text-[#0a0b0d]">
                                    <Sparkles className="h-2.5 w-2.5" />
                                    Featured
                                  </span>
                                )}
                              </div>

                              <p className="mt-1 text-[11px] text-neutral-400">
                                {item.media_type === 'video' && item.embed_provider
                                  ? getVideoProviderLabel(item.embed_provider)
                                  : item.media_role}
                                {item.category ? ` • ${item.category.name}` : ''}
                                {item.verified_views != null
                                  ? ` • ${item.verified_views.toLocaleString()} views`
                                  : ''}
                              </p>

                              <div className="mt-1 flex flex-wrap gap-2 text-[10px] text-neutral-400">
                                <span>
                                  Portfolio: {item.show_in_portfolio ? 'ON' : 'OFF'}
                                </span>
                                <span>&bull;</span>
                                <span>
                                  Client Page:{' '}
                                  {item.show_in_client_showcase ? 'ON' : 'OFF'}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              disabled={idx === 0 || busyId === item.id}
                              onClick={() => handleReorderWork(item, -1)}
                              className="rounded border border-white/10 p-1.5 text-neutral-300 hover:bg-white/10 disabled:opacity-30"
                              title="Move up"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={
                                idx === clientWorks.length - 1 ||
                                busyId === item.id
                              }
                              onClick={() => handleReorderWork(item, 1)}
                              className="rounded border border-white/10 p-1.5 text-neutral-300 hover:bg-white/10 disabled:opacity-30"
                              title="Move down"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                            {item.media_type === 'video' ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setPreviewVideo(item)}
                                  className="rounded border border-white/10 p-1.5 text-neutral-300 hover:bg-white/10"
                                  title="Preview video"
                                >
                                  <Eye className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId === item.id}
                                  onClick={() =>
                                    handleQuickUpdate(
                                      item,
                                      {
                                        show_in_featured_works:
                                          !item.show_in_featured_works,
                                        featured: !item.show_in_featured_works,
                                      },
                                      item.show_in_featured_works
                                        ? 'Removed from Featured Works (kept in client portfolio).'
                                        : 'Marked as Featured Work.',
                                    )
                                  }
                                  className={`rounded border px-2 py-1 text-[10px] font-medium ${
                                    item.show_in_featured_works
                                      ? 'border-[#b8ff3b]/40 bg-[#b8ff3b]/15 text-[#b8ff3b]'
                                      : 'border-white/10 text-neutral-300 hover:bg-white/10'
                                  }`}
                                >
                                  {item.show_in_featured_works
                                    ? 'Remove Featured'
                                    : 'Feature'}
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setPreviewImage(item)}
                                className="rounded border border-white/10 p-1.5 text-neutral-300 hover:bg-white/10"
                                title="Preview poster"
                              >
                                <Eye className="h-3 w-3" />
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={() =>
                                handleQuickUpdate(
                                  item,
                                  {
                                    status:
                                      item.status === 'published'
                                        ? 'draft'
                                        : 'published',
                                  },
                                  item.status === 'published'
                                    ? 'Moved to draft.'
                                    : 'Published.',
                                )
                              }
                              className="rounded border border-white/10 px-2 py-1 text-[10px] text-neutral-200 hover:bg-white/10"
                            >
                              {item.status === 'published'
                                ? 'Unpublish'
                                : 'Publish'}
                            </button>
                            <button
                              type="button"
                              onClick={() => startEditWork(item)}
                              className="rounded border border-white/10 p-1.5 text-neutral-300 hover:bg-white/10"
                              title="Edit details & metrics"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              className="rounded border border-red-500/25 p-1.5 text-red-400 hover:bg-red-500/15"
                              title="Delete work"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>

                        {/* Inline Edit Drawer */}
                        {isEditing && (
                          <div className="mt-4 space-y-3 border-t border-white/10 pt-4">
                            <div className="grid gap-3 sm:grid-cols-2">
                              <input
                                type="text"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                placeholder="Title / caption"
                                className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
                              />
                              <select
                                value={editCategoryId}
                                onChange={(e) =>
                                  setEditCategoryId(e.target.value)
                                }
                                className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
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
                                value={editThumb}
                                onChange={(e) => setEditThumb(e.target.value)}
                                placeholder="Thumbnail URL"
                                className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
                              />
                              {item.media_type === 'video' ? (
                                <input
                                  type="url"
                                  value={editUrl}
                                  onChange={(e) => setEditUrl(e.target.value)}
                                  placeholder="Video URL"
                                  className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
                                />
                              ) : (
                                <select
                                  value={editRole}
                                  onChange={(e) =>
                                    setEditRole(e.target.value as MediaRole)
                                  }
                                  className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
                                >
                                  <option value="poster">Poster</option>
                                  <option value="gallery">Image / Design (shown in Posters)</option>
                                  <option value="branding">Branding / Artwork (shown in Posters)</option>
                                  <option value="thumbnail">Thumbnail / Cover</option>
                                </select>
                              )}
                            </div>

                            <textarea
                              rows={2}
                              value={editDesc}
                              onChange={(e) => setEditDesc(e.target.value)}
                              placeholder="Description"
                              className="w-full rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
                            />

                            {item.media_type === 'video' && (
                              <div className="grid gap-2 sm:grid-cols-3">
                                <input
                                  type="number"
                                  min={0}
                                  value={editViews}
                                  onChange={(e) => setEditViews(e.target.value)}
                                  placeholder="Verified views"
                                  className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
                                />
                                <input
                                  type="number"
                                  min={0}
                                  value={editLikes}
                                  onChange={(e) => setEditLikes(e.target.value)}
                                  placeholder="Likes"
                                  className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
                                />
                                <input
                                  type="number"
                                  min={0}
                                  value={editComments}
                                  onChange={(e) =>
                                    setEditComments(e.target.value)
                                  }
                                  placeholder="Comments"
                                  className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
                                />
                                <input
                                  type="number"
                                  min={0}
                                  value={editFollowers}
                                  onChange={(e) =>
                                    setEditFollowers(e.target.value)
                                  }
                                  placeholder="Followers gained"
                                  className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
                                />
                                <input
                                  type="date"
                                  value={editMeasuredAt}
                                  onChange={(e) =>
                                    setEditMeasuredAt(e.target.value)
                                  }
                                  className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
                                />
                                <input
                                  type="text"
                                  value={editVerifiedBy}
                                  onChange={(e) =>
                                    setEditVerifiedBy(e.target.value)
                                  }
                                  placeholder="Verified by"
                                  className="rounded-lg border border-white/10 bg-[#12151c] px-3 py-1.5 text-xs text-white"
                                />
                              </div>
                            )}

                            <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-300">
                              <select
                                value={editStatus}
                                onChange={(e) =>
                                  setEditStatus(
                                    e.target.value as MediaPublishStatus,
                                  )
                                }
                                className="rounded-lg border border-white/10 bg-[#12151c] px-2.5 py-1 text-xs text-white"
                              >
                                <option value="published">Published</option>
                                <option value="draft">Draft</option>
                              </select>
                              <label className="inline-flex items-center gap-1.5">
                                <input
                                  type="checkbox"
                                  checked={editShowClient}
                                  onChange={(e) =>
                                    setEditShowClient(e.target.checked)
                                  }
                                  className="accent-[#00d26a]"
                                />
                                <span>Client Showcase</span>
                              </label>
                              <label className="inline-flex items-center gap-1.5">
                                <input
                                  type="checkbox"
                                  checked={editShowPortfolio}
                                  onChange={(e) =>
                                    setEditShowPortfolio(e.target.checked)
                                  }
                                  className="accent-[#00d26a]"
                                />
                                <span>Public Portfolio</span>
                              </label>
                              {item.media_type === 'video' && (
                                <label className="inline-flex items-center gap-1.5 text-[#b8ff3b]">
                                  <input
                                    type="checkbox"
                                    checked={editShowFeatured}
                                    onChange={(e) =>
                                      setEditShowFeatured(e.target.checked)
                                    }
                                    className="accent-[#00d26a]"
                                  />
                                  <span>Featured / Viral Work</span>
                                </label>
                              )}
                            </div>

                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingItem(null)}
                                className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-3 py-1.5 text-xs text-neutral-300"
                              >
                                <X className="h-3.5 w-3.5" />
                                <span>Cancel</span>
                              </button>
                              <button
                                type="button"
                                disabled={busyId === editingItem.id}
                                onClick={handleSaveEditWork}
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
                <p className="mt-6 text-center text-xs text-neutral-400">
                  No works under {selectedClient.name} yet. Upload a poster or add
                  an external video above.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Video Preview Modal */}
      {previewVideo && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewVideo(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#12151c] p-5"
          >
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-semibold text-white">
                {previewVideo.title || 'Video Embed Preview'}
              </p>
              <button
                type="button"
                onClick={() => setPreviewVideo(null)}
                className="rounded p-1 text-neutral-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <VideoEmbedPlayer media={previewVideo} dark autoActivate />
          </div>
        </div>
      )}

      {/* Poster Preview Modal */}
      {previewImage && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewImage(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl border border-white/10 bg-[#12151c] p-4"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="truncate text-xs font-semibold text-white">
                {previewImage.title || previewImage.caption || 'Poster Preview'}
              </p>
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                aria-label="Close poster preview"
                className="rounded p-1 text-neutral-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex max-h-[75vh] items-center justify-center overflow-auto rounded-xl bg-[#0c0e12] p-2">
              <img
                src={previewImage.media_url}
                alt={previewImage.alt_text || previewImage.title || 'Poster preview'}
                className="max-h-[70vh] w-auto max-w-full rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Client Work"
        description={`Delete "${deleteTarget?.title || deleteTarget?.caption || 'this work'}"? This permanently removes the record and any stored image.`}
        confirmLabel="Delete Work"
        busy={Boolean(deleteTarget && busyId === deleteTarget.id)}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminShell>
  )
}

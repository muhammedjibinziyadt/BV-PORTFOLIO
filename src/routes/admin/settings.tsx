import { createFileRoute, useRouter } from '@tanstack/react-router'
import { Plus, Save, Trash2 } from 'lucide-react'
import { useState } from 'react'
import {
  AdminAuthRequiredCard,
  AdminToast,
  type ToastMessage,
} from '@/components/admin/AdminFeedback'
import { AdminShell } from '@/components/admin/AdminShell'
import {
  adminUpdateSiteSettingsFn,
  fetchAdminSettingsState,
} from '@/lib/server/admin.functions'
import type { SocialLinkItem } from '@/types/database'

export const Route = createFileRoute('/admin/settings')({
  loader: () => fetchAdminSettingsState(),
  head: () => ({
    meta: [{ title: 'Site Content — Betroverse Admin' }, { name: 'robots', content: 'noindex, nofollow' }],
  }),
  component: AdminSettingsPage,
})

function AdminSettingsPage() {
  const { configured, authenticated, adminEmail, adminRole, settings } =
    Route.useLoaderData()
  const router = useRouter()

  const [siteTitle, setSiteTitle] = useState(settings.site_title)
  const [brandName, setBrandName] = useState(settings.brand_name)
  const [tagline, setTagline] = useState(settings.tagline)
  const [heroBadge, setHeroBadge] = useState(settings.hero_badge)
  const [heroHeadlinePrimary, setHeroHeadlinePrimary] = useState(
    settings.hero_headline_primary,
  )
  const [heroHeadlineSecondary, setHeroHeadlineSecondary] = useState(
    settings.hero_headline_secondary,
  )
  const [heroDescription, setHeroDescription] = useState(
    settings.hero_description,
  )
  const [agencyIntroHeading, setAgencyIntroHeading] = useState(
    settings.agency_intro_heading,
  )
  const [agencyDescription, setAgencyDescription] = useState(
    settings.agency_description,
  )
  const [contactHeading, setContactHeading] = useState(settings.contact_heading)
  const [contactDescription, setContactDescription] = useState(
    settings.contact_description,
  )
  const [contactEmail, setContactEmail] = useState(settings.contact_email)
  const [contactPhone, setContactPhone] = useState(settings.contact_phone ?? '')
  const [contactLocation, setContactLocation] = useState(
    settings.contact_location ?? '',
  )
  const [socialLinks, setSocialLinks] = useState<SocialLinkItem[]>(
    settings.social_links,
  )
  const [marqueeItems, setMarqueeItems] = useState<string[]>(
    settings.marquee_items,
  )
  const [newMarqueeItem, setNewMarqueeItem] = useState('')

  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState<ToastMessage | null>(null)

  if (configured && !authenticated) {
    return (
      <AdminShell adminEmail={null} configured={configured}>
        <AdminAuthRequiredCard />
      </AdminShell>
    )
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await adminUpdateSiteSettingsFn({
        data: {
          site_title: siteTitle,
          brand_name: brandName,
          tagline,
          hero_badge: heroBadge,
          hero_headline_primary: heroHeadlinePrimary,
          hero_headline_secondary: heroHeadlineSecondary,
          hero_description: heroDescription,
          agency_intro_heading: agencyIntroHeading,
          agency_description: agencyDescription,
          contact_heading: contactHeading,
          contact_description: contactDescription,
          contact_email: contactEmail,
          contact_phone: contactPhone.trim() || null,
          contact_location: contactLocation.trim() || null,
          social_links: socialLinks.filter(
            (s) => s.label.trim() && s.url.trim(),
          ),
          marquee_items: marqueeItems.filter((m) => m.trim().length > 0),
        },
      })
      setToast({
        id: Date.now(),
        type: 'success',
        text: 'Website content settings saved and synced to public showcase.',
      })
      await router.invalidate()
    } catch (err) {
      setToast({
        id: Date.now(),
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save settings.',
      })
    } finally {
      setSaving(false)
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
            Website Content Management
          </h1>
          <p className="mt-1 text-xs text-neutral-400">
            Update public website title, homepage showcase copy, contact
            details, marquee labels, and social links.
          </p>
        </div>
      </div>

      <form onSubmit={handleSave} className="mt-6 space-y-6">
        {/* Identity & Hero */}
        <section className="space-y-4 rounded-xl border border-white/10 bg-[#12151c] p-6">
          <h2 className="text-sm font-semibold text-white">
            Brand &amp; Homepage Hero
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-neutral-300">
                Website Title *
              </label>
              <input
                type="text"
                required
                value={siteTitle}
                onChange={(e) => setSiteTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-300">
                Brand Name *
              </label>
              <input
                type="text"
                required
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-300">
                Footer Tagline *
              </label>
              <input
                type="text"
                required
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-300">
                Hero Eyebrow Badge *
              </label>
              <input
                type="text"
                required
                value={heroBadge}
                onChange={(e) => setHeroBadge(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-300">
                Hero Headline (Primary) *
              </label>
              <input
                type="text"
                required
                value={heroHeadlinePrimary}
                onChange={(e) => setHeroHeadlinePrimary(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-300">
                Hero Headline (Muted Contrast) *
              </label>
              <input
                type="text"
                required
                value={heroHeadlineSecondary}
                onChange={(e) => setHeroHeadlineSecondary(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-neutral-300">
              Hero Description *
            </label>
            <textarea
              rows={2}
              required
              value={heroDescription}
              onChange={(e) => setHeroDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
            />
          </div>
        </section>

        {/* Agency Intro & Marquee */}
        <section className="space-y-4 rounded-xl border border-white/10 bg-[#12151c] p-6">
          <h2 className="text-sm font-semibold text-white">
            Agency Introduction &amp; Showcase Marquee
          </h2>
          <div>
            <label className="block text-xs text-neutral-300">
              Agency Intro Heading *
            </label>
            <input
              type="text"
              required
              value={agencyIntroHeading}
              onChange={(e) => setAgencyIntroHeading(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
            />
          </div>
          <div>
            <label className="block text-xs text-neutral-300">
              Agency Description *
            </label>
            <textarea
              rows={3}
              required
              value={agencyDescription}
              onChange={(e) => setAgencyDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-neutral-300">
              Marquee Banner Items
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {marqueeItems.map((item, idx) => (
                <span
                  key={`${item}-${idx}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0c0e12] px-3 py-1 text-xs text-white"
                >
                  <span>{item}</span>
                  {marqueeItems.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setMarqueeItems((prev) =>
                          prev.filter((_, i) => i !== idx),
                        )
                      }
                      className="text-neutral-400 hover:text-red-400"
                    >
                      &times;
                    </button>
                  )}
                </span>
              ))}
            </div>
            <div className="mt-2 flex max-w-sm gap-2">
              <input
                type="text"
                value={newMarqueeItem}
                onChange={(e) => setNewMarqueeItem(e.target.value)}
                placeholder="Add marquee keyword..."
                className="flex-1 rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-1.5 text-xs text-white"
              />
              <button
                type="button"
                onClick={() => {
                  const val = newMarqueeItem.trim()
                  if (!val) return
                  setMarqueeItems((prev) => [...prev, val])
                  setNewMarqueeItem('')
                }}
                className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-neutral-200 hover:bg-white/5"
              >
                Add
              </button>
            </div>
          </div>
        </section>

        {/* Contact & Social Links */}
        <section className="space-y-4 rounded-xl border border-white/10 bg-[#12151c] p-6">
          <h2 className="text-sm font-semibold text-white">
            Contact Information &amp; Social Media Links
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-neutral-300">
                Contact Heading *
              </label>
              <input
                type="text"
                required
                value={contactHeading}
                onChange={(e) => setContactHeading(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-300">
                Contact Email *
              </label>
              <input
                type="email"
                required
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-300">
                Phone (Optional)
              </label>
              <input
                type="text"
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-xs text-neutral-300">
                Studio Location (Optional)
              </label>
              <input
                type="text"
                value={contactLocation}
                onChange={(e) => setContactLocation(e.target.value)}
                placeholder="e.g. Dubai / Remote"
                className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-neutral-300">
              Contact Description *
            </label>
            <textarea
              rows={2}
              required
              value={contactDescription}
              onChange={(e) => setContactDescription(e.target.value)}
              className="mt-1 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="space-y-2.5 pt-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-neutral-300">
                Social Media Links
              </label>
              <button
                type="button"
                onClick={() =>
                  setSocialLinks((prev) => [...prev, { label: '', url: '' }])
                }
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-neutral-200 hover:bg-white/5"
              >
                <Plus className="h-3 w-3" />
                <span>Add Social Link</span>
              </button>
            </div>
            {socialLinks.map((link, idx) => (
              <div key={idx} className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={link.label}
                  onChange={(e) =>
                    setSocialLinks((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, label: e.target.value } : item,
                      ),
                    )
                  }
                  placeholder="Label (e.g. Instagram)"
                  className="w-40 rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
                />
                <input
                  type="url"
                  value={link.url}
                  onChange={(e) =>
                    setSocialLinks((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, url: e.target.value } : item,
                      ),
                    )
                  }
                  placeholder="https://..."
                  className="flex-1 rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() =>
                    setSocialLinks((prev) => prev.filter((_, i) => i !== idx))
                  }
                  className="rounded-lg border border-red-500/20 p-2 text-red-400 hover:bg-red-500/15"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!configured || saving}
            className="inline-flex items-center gap-2 rounded-lg bg-[#00d26a] px-6 py-2.5 text-xs font-semibold text-[#0a0b0d] disabled:opacity-40"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Saving Settings...' : 'Save Website Content'}</span>
          </button>
        </div>
      </form>
    </AdminShell>
  )
}

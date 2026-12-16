import type { Metadata } from 'next'
import { AdminSettingsClient } from '@/components/admin/AdminSettingsClient'
import { fetchAdminSettingsState } from '@/lib/server/admin.functions'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Site Content — Betroverse Admin',
  robots: { index: false, follow: false },
}

export default async function AdminSettingsPage() {
  const initialData = await fetchAdminSettingsState()
  return <AdminSettingsClient initialData={initialData} />
}

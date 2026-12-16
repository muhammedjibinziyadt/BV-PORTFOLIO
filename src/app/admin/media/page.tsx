import type { Metadata } from 'next'
import { AdminMediaClient } from '@/components/admin/AdminMediaClient'
import { fetchAdminMediaLibraryState } from '@/lib/server/admin.functions'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Media Library — Betroverse Admin',
  robots: { index: false, follow: false },
}

export default async function AdminMediaPage() {
  const initialData = await fetchAdminMediaLibraryState()
  return <AdminMediaClient initialData={initialData} />
}

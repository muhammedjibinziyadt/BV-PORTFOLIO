import type { Metadata } from 'next'
import { AdminProjectsClient } from '@/components/admin/AdminProjectsClient'
import { fetchAdminDashboardState } from '@/lib/server/admin.functions'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Projects — Betroverse Admin',
  robots: { index: false, follow: false },
}

export default async function AdminProjectsPage() {
  const initialData = await fetchAdminDashboardState()
  return <AdminProjectsClient initialData={initialData} />
}

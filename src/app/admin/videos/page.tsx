import type { Metadata } from 'next'
import { AdminVideosClient } from '@/components/admin/AdminVideosClient'
import { fetchAdminVideosState } from '@/lib/server/admin.functions'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Videos — Betroverse Admin',
  robots: { index: false, follow: false },
}

export default async function AdminVideosPage() {
  const initialData = await fetchAdminVideosState()
  return <AdminVideosClient initialData={initialData} />
}

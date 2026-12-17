import type { Metadata } from 'next'
import { AdminHeroVideosClient } from '@/components/admin/AdminHeroVideosClient'
import { fetchAdminHeroVideosState } from '@/lib/server/admin.functions'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Hero Video Manager — Betroverse Admin',
  robots: { index: false, follow: false },
}

export default async function AdminHeroVideosPage() {
  const initialData = await fetchAdminHeroVideosState()
  return <AdminHeroVideosClient initialData={initialData} />
}

import type { Metadata } from 'next'
import { AdminCategoriesClient } from '@/components/admin/AdminCategoriesClient'
import { fetchAdminCategoriesState } from '@/lib/server/admin.functions'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Categories — Betroverse Admin',
  robots: { index: false, follow: false },
}

export default async function AdminCategoriesPage() {
  const initialData = await fetchAdminCategoriesState()
  return <AdminCategoriesClient initialData={initialData} />
}

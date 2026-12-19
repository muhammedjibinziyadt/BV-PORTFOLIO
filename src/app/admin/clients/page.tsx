import type { Metadata } from 'next'
import { AdminClientsClient } from '@/components/admin/AdminClientsClient'
import { fetchAdminClientsState } from '@/lib/server/admin.functions'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Client Works — Betroverse Admin',
  robots: { index: false, follow: false },
}

export default async function AdminClientsPage({
  searchParams,
}: {
  searchParams?: Promise<{ client?: string; new?: string }>
}) {
  const params = (await searchParams) ?? {}
  const initialData = await fetchAdminClientsState(params.client ?? null)
  return (
    <AdminClientsClient
      initialData={initialData}
      defaultOpenAddWork={params.new === '1'}
    />
  )
}

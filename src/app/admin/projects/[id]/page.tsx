import type { Metadata } from 'next'
import { AdminProjectEditorClient } from '@/components/admin/AdminProjectEditorClient'
import { fetchAdminProjectEditorState } from '@/lib/server/admin.functions'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Edit Project — Betroverse Admin',
  robots: { index: false, follow: false },
}

export default async function AdminProjectEditorPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const initialData = await fetchAdminProjectEditorState({ data: { id } })
  return <AdminProjectEditorClient initialData={initialData} />
}

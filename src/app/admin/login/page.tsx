import type { Metadata } from 'next'
import { AdminLoginClient } from '@/components/admin/AdminLoginClient'
import { fetchAdminDashboardState } from '@/lib/server/admin.functions'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Admin Sign In — Betroverse',
  robots: { index: false, follow: false },
}

export default async function AdminLoginPage() {
  const { configured, authenticated } = await fetchAdminDashboardState()
  return (
    <AdminLoginClient configured={configured} authenticated={authenticated} />
  )
}

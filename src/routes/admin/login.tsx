import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, Shield } from 'lucide-react'
import { useEffect, useState } from 'react'
import { adminSignInFn, fetchAdminDashboardState } from '@/lib/server/admin.functions'

export const Route = createFileRoute('/admin/login')({
  loader: () => fetchAdminDashboardState(),
  head: () => ({
    meta: [{ title: 'Admin Sign In — Betroverse' }, { name: 'robots', content: 'noindex, nofollow' }],
  }),
  component: AdminLoginPage,
})

function AdminLoginPage() {
  const { configured, authenticated } = Route.useLoaderData()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (authenticated) {
      void navigate({ to: '/admin' })
    }
  }, [authenticated, navigate])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await adminSignInFn({ data: { email, password } })
      await navigate({ to: '/admin' })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#0c0e12] px-4 text-neutral-100">
      <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#12151c] p-7 shadow-2xl">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#00d26a] text-[#0a0b0d]">
            <Shield className="h-4 w-4" />
          </span>
          <div>
            <h1 className="text-base font-semibold text-white">
              Betroverse Admin
            </h1>
            <p className="text-xs text-neutral-400">
              Authorized studio credentials required
            </p>
          </div>
        </div>

        {!configured && (
          <div className="mt-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            Configure <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
            <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> in{' '}
            <code className="font-mono">.env</code> before signing in.
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="admin-email"
              className="block text-xs font-medium text-neutral-300"
            >
              Admin Email
            </label>
            <input
              id="admin-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@betroverse.com"
              className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-sm text-white placeholder:text-neutral-500 focus:border-[#00d26a] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-medium text-neutral-300"
            >
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#0c0e12] px-3 py-2 text-sm text-white focus:border-[#00d26a] focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={!configured || submitting}
            className="w-full rounded-lg bg-[#00d26a] py-2.5 text-xs font-semibold text-[#0a0b0d] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {submitting ? 'Signing in...' : 'Sign In to Admin'}
          </button>
        </form>

        <div className="mt-6 border-t border-white/10 pt-4 text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Return to Public Showcase</span>
          </Link>
        </div>
      </div>
    </main>
  )
}

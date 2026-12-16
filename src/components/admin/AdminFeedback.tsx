import { Link } from '@tanstack/react-router'
import { AlertTriangle, CheckCircle2, Shield, X, XCircle } from 'lucide-react'

export interface ToastMessage {
  id: number
  type: 'success' | 'error'
  text: string
}

export function AdminToast({
  toast,
  onDismiss,
}: {
  toast: ToastMessage | null
  onDismiss: () => void
}) {
  if (!toast) return null

  const isSuccess = toast.type === 'success'
  return (
    <div
      role="status"
      aria-live="polite"
      className={`mb-5 flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
        isSuccess
          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
          : 'border-red-500/30 bg-red-500/10 text-red-200'
      }`}
    >
      <div className="flex items-center gap-2.5">
        {isSuccess ? (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#00d26a]" />
        ) : (
          <XCircle className="h-4 w-4 shrink-0 text-red-400" />
        )}
        <span>{toast.text}</span>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="rounded p-1 opacity-70 hover:bg-white/10 hover:opacity-100"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = true,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  destructive?: boolean
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  if (!open) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[#12151c] p-6 shadow-2xl">
        <div className="flex items-start gap-3">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
              destructive
                ? 'bg-red-500/15 text-red-400'
                : 'bg-amber-500/15 text-amber-300'
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-white">{title}</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-neutral-400">
              {description}
            </p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-neutral-300 hover:bg-white/5 disabled:opacity-40"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={`rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-40 ${
              destructive
                ? 'bg-red-500 text-white hover:bg-red-600'
                : 'bg-[#00d26a] text-[#0a0b0d]'
            }`}
          >
            {busy ? 'Working...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

export function AdminAuthRequiredCard() {
  return (
    <div className="mx-auto max-w-md rounded-2xl border border-white/10 bg-[#12151c] p-8 text-center">
      <span className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-[#00d26a]/15 text-[#00d26a]">
        <Shield className="h-5 w-5" />
      </span>
      <h1 className="mt-4 text-lg font-semibold text-white">
        Admin Session Required
      </h1>
      <p className="mt-2 text-xs leading-relaxed text-neutral-400">
        Sign in with an authorized Betroverse administrator account to manage
        projects, media, categories, and website settings.
      </p>
      <Link
        to="/admin/login"
        className="mt-5 inline-flex rounded-lg bg-[#00d26a] px-5 py-2.5 text-xs font-semibold text-[#0a0b0d]"
      >
        Go to Admin Sign In
      </Link>
    </div>
  )
}

import React, { useEffect, useState } from 'react'
import { CheckCircle2, KeyRound, RefreshCw, ShieldCheck, XCircle } from 'lucide-react'
import { useFestStore, type PasswordResetRequest } from '@/store/useFestStore'
import { Modal } from '@/components/ui/Modal'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { cn } from '@/utils/cn'

/** "3 min ago" for a timestamp from the database, so the admin sees how fresh a request is. */
function askedAgo(iso: string): string {
  const at = Date.parse(iso)
  if (Number.isNaN(at)) return ''
  const mins = Math.max(0, Math.round((Date.now() - at) / 60000))
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours} hr ago`
  return `${Math.round(hours / 24)} day ago`
}

interface PasswordResetPanelProps {
  light: boolean
  /** Compact hides the explanation line, for the Colleges page banner. */
  compact?: boolean
}

/**
 * The one place the Super Admin answers a college's password request. The list comes
 * from the database, so a request made on a college's own phone shows up here after
 * Refresh. Approving types a new password and writes it to Supabase Auth as well.
 */
export const PasswordResetPanel: React.FC<PasswordResetPanelProps> = ({ light, compact = false }) => {
  const requests = useFestStore((s) => s.passwordResetRequests)
  const loading = useFestStore((s) => s.passwordResetsLoading)
  const error = useFestStore((s) => s.passwordResetsError)
  const loadedAt = useFestStore((s) => s.passwordResetsLoadedAt)
  const loadRequests = useFestStore((s) => s.loadPasswordResetRequests)
  const approveReset = useFestStore((s) => s.approvePasswordReset)
  const dismissReset = useFestStore((s) => s.dismissPasswordReset)

  const [approving, setApproving] = useState<PasswordResetRequest | null>(null)
  const [newPassword, setNewPassword] = useState('')
  const [actionError, setActionError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    void loadRequests()
  }, [loadRequests])

  const pending = requests.filter((r) => r.status === 'pending')

  const openApprove = (request: PasswordResetRequest) => {
    setApproving(request)
    setNewPassword('')
    setActionError(null)
  }

  const closeApprove = () => {
    setApproving(null)
    setNewPassword('')
    setActionError(null)
  }

  const handleApprove = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!approving || saving) return
    setSaving(true)
    setActionError(null)
    const result = await approveReset(approving.id, newPassword)
    setSaving(false)
    if (!result.ok) {
      setActionError(result.error ?? 'The password could not be set.')
      return
    }
    closeApprove()
  }

  const handleDismiss = async (request: PasswordResetRequest) => {
    setActionError(null)
    const result = await dismissReset(request.id)
    if (!result.ok) setActionError(result.error ?? 'The request could not be rejected.')
  }

  return (
    <div
      className={cn(
        'rounded-2xl border p-5 space-y-4',
        light ? 'tf-card-light' : 'tf-card-dark',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-heading text-base font-bold flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#F5A623]" />
            Pending Requests ({pending.length})
          </h2>
          {!compact && (
            <p className="text-[11px] opacity-65 mt-1">
              A college asks from Login → Forgot Password. Approving sets a new password, which
              the college signs in with; the request is then marked approved.
            </p>
          )}
          <p className="text-[11px] opacity-50 mt-1">
            {loadedAt
              ? `Last checked ${new Date(loadedAt).toLocaleTimeString()}`
              : 'Not checked yet'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadRequests()}
          disabled={loading}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-bold border transition cursor-pointer',
            light
              ? 'border-[#1c1b1f]/15 text-[#1c1b1f] hover:bg-[#1c1b1f]/5'
              : 'border-white/15 text-slate-200 hover:bg-white/10',
            loading && 'opacity-60',
          )}
        >
          <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
          <span>{loading ? 'Checking…' : 'Refresh'}</span>
        </button>
      </div>

      {error && (
        <p className="text-xs font-medium text-[#FF6B4A] bg-[#E45231]/10 border border-[#E45231]/30 rounded-xl px-3.5 py-2.5">
          {error}
        </p>
      )}

      {actionError && !approving && (
        <p className="text-xs font-medium text-[#FF6B4A] bg-[#E45231]/10 border border-[#E45231]/30 rounded-xl px-3.5 py-2.5">
          {actionError}
        </p>
      )}

      {pending.length === 0 ? (
        <p className="text-xs opacity-65 py-5 text-center">
          No pending password reset requests. Press Refresh to check again.
        </p>
      ) : (
        <div className="space-y-2.5">
          {pending.map((request) => (
            <div
              key={request.id}
              className={cn(
                'rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3',
                light ? 'bg-amber-50/70 border-amber-200' : 'bg-[#090F24] border-[#F5A623]/30',
              )}
            >
              <div className="space-y-1 text-xs min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold px-2 py-0.5 rounded bg-[#38BDF8]/15 text-[#38BDF8]">
                    {request.username || request.collegeId}
                  </span>
                  <span className="font-heading font-bold text-sm">{request.displayName}</span>
                  <StatusBadge label="Pending" variant="gold" />
                </div>
                <p className="opacity-75">
                  Asked {askedAgo(request.requestedAt)} — the password is unchanged until you set one.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openApprove(request)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-3.5 py-2 text-xs font-bold cursor-pointer hover:bg-emerald-500/30"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Set password &amp; approve
                </button>
                <button
                  type="button"
                  onClick={() => void handleDismiss(request)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500/15 text-rose-400 px-3 py-2 text-xs font-semibold cursor-pointer hover:bg-rose-500/25"
                >
                  <XCircle className="w-3.5 h-3.5" /> Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={approving !== null}
        onClose={closeApprove}
        title="Set a new password"
        subtitle={
          approving
            ? `${approving.displayName} (${approving.username || approving.collegeId}) will sign in with this password.`
            : undefined
        }
        light={light}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleApprove} autoComplete="off" className="space-y-4">
          <div>
            <label className="text-xs font-semibold block mb-1.5">New password</label>
            <input
              type="text"
              name="new-leader-password-no-autofill"
              autoComplete="off"
              data-lpignore="true"
              data-form-type="other"
              autoFocus
              required
              minLength={4}
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value)
                if (actionError) setActionError(null)
              }}
              placeholder="At least 4 characters"
              className={cn(
                'w-full rounded-xl border px-3 py-2.5 text-sm font-mono outline-none',
                light ? 'border-[#1c1b1f]/15 bg-[#e6e4df]' : 'border-white/[0.12] bg-white/[0.04]',
              )}
            />
            <p className="text-[11px] opacity-60 mt-1.5">
              Read this password to the college yourself. Nothing is sent to them automatically.
            </p>
          </div>

          {actionError && <p className="text-xs font-semibold text-rose-400">{actionError}</p>}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={closeApprove}
              className="rounded-xl border border-current/15 px-4 py-2 text-xs font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || newPassword.trim().length < 4}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full tf-gradient-pill px-4 py-2 text-xs font-bold cursor-pointer hover:brightness-105',
                (saving || newPassword.trim().length < 4) && 'opacity-60',
              )}
            >
              <KeyRound className="w-3.5 h-3.5" />
              {saving ? 'Setting…' : 'Set password & approve'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}

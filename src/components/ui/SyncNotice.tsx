import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, RefreshCw, X } from 'lucide-react'
import { getLastRemoteSyncError } from '@/lib/supabaseSync'
import { hasSupabaseSession } from '@/lib/supabaseAuth'
import { isSupabaseConfigured, supabase } from '@/utils/supabase'
import { syncFestStateFromSupabase, useFestStore } from '@/store/useFestStore'
import { cn } from '@/utils/cn'

/** Staff roles keep their own working copy of the board while they are not signed
 *  into the shared database. That is deliberate, but we also try token refresh
 *  automatically and let the user reconnect or dismiss the notice cleanly. */
const STAFF_ROLES = ['super_admin', 'college_leader', 'judge']
const DISMISS_KEY = 'thanafus_sync_notice_dismissed'

export const SyncNotice: React.FC<{ light?: boolean }> = ({ light }) => {
  const role = useFestStore((state) => state.authenticatedRole)
  const showToast = useFestStore((state) => state.showToast)
  const [connected, setConnected] = useState<boolean | null>(null)
  const [syncError, setSyncError] = useState<string | null>(null)
  const [retrying, setRetrying] = useState(false)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    if (!isSupabaseConfigured) return
    let alive = true

    const check = async () => {
      let ok = await hasSupabaseSession()
      if (!ok && supabase) {
        try {
          const { data } = await supabase.auth.refreshSession()
          ok = Boolean(data.session)
        } catch {
          ok = false
        }
      }
      if (!alive) return
      setConnected(ok)
      setSyncError(getLastRemoteSyncError())
      if (ok) {
        setDismissed(false)
        try {
          window.sessionStorage.removeItem(DISMISS_KEY)
        } catch {
          // ignore
        }
      }
    }

    check()
    const timer = window.setInterval(check, 6000)

    const authSub = supabase?.auth.onAuthStateChange((event, session) => {
      if (!alive) return
      const ok = Boolean(session)
      setConnected(ok)
      if (ok && event === 'SIGNED_IN') {
        setDismissed(false)
        void syncFestStateFromSupabase(true)
      }
    })

    window.addEventListener('focus', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      alive = false
      window.clearInterval(timer)
      authSub?.data.subscription.unsubscribe()
      window.removeEventListener('focus', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])

  const handleRetry = async () => {
    setRetrying(true)
    try {
      if (supabase) {
        await supabase.auth.refreshSession().catch(() => {})
      }
      const ok = await hasSupabaseSession()
      setConnected(ok)
      if (ok) {
        await syncFestStateFromSupabase(true)
        showToast('Reconnected to shared database')
      } else {
        showToast('No active Supabase login session — please sign in again')
      }
    } finally {
      setRetrying(false)
    }
  }

  const handleDismiss = () => {
    setDismissed(true)
    try {
      window.sessionStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // ignore
    }
  }

  if (!isSupabaseConfigured) return null
  if (dismissed) return null
  if (!role || !STAFF_ROLES.includes(role)) return null
  if (connected !== false && !syncError) return null

  return (
    <div
      className={cn(
        'mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-[11px] font-semibold',
        light
          ? 'border-[#B26A0B]/35 bg-[#FDF1DC]/70 text-[#B26A0B]'
          : 'border-[#F5A21F]/35 bg-[#F5A21F]/10 text-[#B26A0B]',
      )}
      role="status"
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        {connected === false ? (
          <>
            <span>
              This browser is showing its own saved copy, not the shared database.
            </span>
            <Link to="/login" className="underline underline-offset-2 font-bold">
              Sign in again
            </Link>
            <span className="opacity-80">to load live shared data.</span>
          </>
        ) : (
          <span>
            Database sync issue: <strong>{syncError}</strong>
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => void handleRetry()}
          disabled={retrying}
          className={cn(
            'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold transition cursor-pointer disabled:opacity-50',
            light
              ? 'border-[#B26A0B]/30 bg-white/50 hover:bg-white/80'
              : 'border-[#F5A21F]/35 bg-white/5 hover:bg-white/15',
          )}
        >
          <RefreshCw className={cn('w-3 h-3', retrying && 'animate-spin')} />
          Retry
        </button>
        <button
          type="button"
          onClick={handleDismiss}
          className="rounded-full p-1 opacity-65 hover:opacity-100 cursor-pointer"
          aria-label="Dismiss sync notice"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  )
}

import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle } from 'lucide-react'
import { hasSupabaseSession } from '@/lib/supabaseAuth'
import { isSupabaseConfigured } from '@/utils/supabase'
import { useFestStore } from '@/store/useFestStore'
import { cn } from '@/utils/cn'

/** Staff roles keep their own working copy of the board while they are not signed
 *  into the shared database. That is deliberate, but it must never be silent: a
 *  stale local board looks exactly like a live one. */
const STAFF_ROLES = ['super_admin', 'college_leader', 'judge']

export const SyncNotice: React.FC<{ light?: boolean }> = ({ light }) => {
  const role = useFestStore((state) => state.authenticatedRole)
  const [connected, setConnected] = useState<boolean | null>(null)

  useEffect(() => {
    if (!isSupabaseConfigured) return
    let alive = true
    const check = () => {
      hasSupabaseSession().then((ok) => {
        if (alive) setConnected(ok)
      })
    }
    check()
    const timer = window.setInterval(check, 5000)
    // Coming back to the tab, or just having signed in, should clear the notice at once.
    window.addEventListener('focus', check)
    document.addEventListener('visibilitychange', check)
    return () => {
      alive = false
      window.clearInterval(timer)
      window.removeEventListener('focus', check)
      document.removeEventListener('visibilitychange', check)
    }
  }, [])

  if (!isSupabaseConfigured) return null
  if (connected !== false) return null
  if (!role || !STAFF_ROLES.includes(role)) return null

  return (
    <div
      className={cn(
        'mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border px-3 py-2 text-[11px] font-semibold',
        light
          ? 'border-[#B45309]/40 bg-[#B45309]/10 text-[#7C2D12]'
          : 'border-[#F4A629]/50 bg-[#F4A629]/10 text-[#F4A629]',
      )}
      role="status"
    >
      <AlertTriangle className="h-3.5 w-3.5" />
      <span>
        This browser is showing its own saved copy, not the shared database, so the numbers here can
        differ from the real ones.
      </span>
      <Link to="/login" className="underline underline-offset-2">
        Sign in again
      </Link>
      <span>to load the shared schedule.</span>
    </div>
  )
}
